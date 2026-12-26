import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env";

export type DbState = {
  configured: boolean;
  connected: boolean;
  readyState: number;
  state: "disabled" | "disconnected" | "connected" | "connecting" | "disconnecting" | "unknown";
  name: string | null;
  host: string | null;
};

const stateMap: Record<number, DbState["state"]> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

function getSrvHostname(uri: string): string | null {
  if (!uri.startsWith("mongodb+srv://")) return null;
  try {
    // URL parser handles credentials safely; we only return hostname (no credentials).
    const parsed = new URL(uri);
    return parsed.hostname || null;
  } catch {
    // Fallback parse without exposing credentials.
    const withoutScheme = uri.slice("mongodb+srv://".length);
    const atIndex = withoutScheme.lastIndexOf("@");
    const authority = atIndex >= 0 ? withoutScheme.slice(atIndex + 1) : withoutScheme;
    const host = authority.split(/[/?]/)[0]?.trim();
    return host || null;
  }
}

async function ensureMongoSrvDnsResolution(uri: string): Promise<void> {
  const hostname = getSrvHostname(uri);
  if (!hostname) return;

  const srvName = `_mongodb._tcp.${hostname}`;
  const lookupSrv = () => dns.promises.resolveSrv(srvName);
  const lookupTxt = () => dns.promises.resolveTxt(hostname);

  try {
    await Promise.all([lookupSrv(), lookupTxt()]);
    return;
  } catch (osError) {
    // OS DNS failed (common local issue: ECONNREFUSED). Fall back to public DNS
    // only for this process so the MongoDB driver can resolve SRV/TXT records.
    // No credentials are involved.
    const fallbackServers = ["1.1.1.1", "1.0.0.1"];
    console.warn(
      `[db] OS DNS SRV/TXT lookup failed for MongoDB Atlas host "${hostname}". Retrying with DNS fallback (${fallbackServers.join(", ")}).`
    );
    dns.setServers(fallbackServers);

    try {
      await Promise.all([lookupSrv(), lookupTxt()]);
      console.warn(`[db] DNS fallback succeeded for MongoDB Atlas SRV/TXT lookup.`);
    } catch (fallbackError) {
      // Throw the fallback error (most relevant after fallback attempt) but keep context.
      const osMsg = osError instanceof Error ? osError.message : String(osError);
      const fbMsg = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new Error(
        `MongoDB SRV/TXT DNS lookup failed. OS DNS error: ${osMsg}. Fallback DNS error: ${fbMsg}`
      );
    }
  }
}

export function getDbState(): DbState {
  const readyState = mongoose.connection.readyState;
  const configured = Boolean(env.MONGODB_URI);

  return {
    configured,
    connected: readyState === 1,
    readyState,
    state: configured ? stateMap[readyState] ?? "unknown" : "disabled",
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
  };
}

export async function connectDB(): Promise<DbState> {
  mongoose.set("strictQuery", true);

  if (!env.MONGODB_URI) {
    // Fail fast instead of letting Mongoose buffer queries indefinitely.
    mongoose.set("bufferCommands", false);
    console.warn("[db] MONGODB_URI not set. Server will start, but database features are disabled.");
    return getDbState();
  }

  if (mongoose.connection.readyState === 1) {
    return getDbState();
  }

  try {
    await ensureMongoSrvDnsResolution(env.MONGODB_URI);

    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    const state = getDbState();
    console.log(`[db] Connected to MongoDB${state.name ? ` (${state.name})` : ""}`);
    return state;
  } catch (error) {
    // In dev the server may continue running; disable buffering so DB-backed
    // routes return an error immediately instead of hanging.
    mongoose.set("bufferCommands", false);
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
