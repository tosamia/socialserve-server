import dotenv from "dotenv";

dotenv.config();

type NodeEnv = "development" | "test" | "production";

export type Env = {
  NODE_ENV: NodeEnv;
  PORT: number;
  MONGODB_URI?: string;
  CLIENT_URLS: string[];
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_JWKS_URL?: string;
  BETTER_AUTH_ISSUER?: string;
  BETTER_AUTH_AUDIENCE?: string;
};

function parseNodeEnv(value: string | undefined): NodeEnv {
  if (value === "production" || value === "test" || value === "development") {
    return value;
  }
  return "development";
}

function parsePort(value: string | undefined): number {
  const parsed = Number(value ?? 5000);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return parsed;
}

function parseClientUrls(value: string | undefined): string[] {
  if (!value) return ["http://localhost:3000"];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function optionalUrl(name: string, value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).toString().replace(/\/$/, "");
  } catch {
    throw new Error(`Invalid ${name} URL: ${value}`);
  }
}

function optionalMongoUri(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("mongodb://") && !trimmed.startsWith("mongodb+srv://")) {
    throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://");
  }
  return trimmed;
}

const betterAuthUrl = optionalUrl("BETTER_AUTH_URL", process.env.BETTER_AUTH_URL);

export const env: Env = {
  NODE_ENV: parseNodeEnv(process.env.NODE_ENV),
  PORT: parsePort(process.env.PORT),
  MONGODB_URI: optionalMongoUri(process.env.MONGODB_URI),
  CLIENT_URLS: parseClientUrls(process.env.CLIENT_URL),
  BETTER_AUTH_URL: betterAuthUrl,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_JWKS_URL: optionalUrl("BETTER_AUTH_JWKS_URL", process.env.BETTER_AUTH_JWKS_URL),
  // Keep issuer/audience consistent with BetterAuth (defaults to BETTER_AUTH_URL).
  BETTER_AUTH_ISSUER: optionalUrl("BETTER_AUTH_ISSUER", process.env.BETTER_AUTH_ISSUER) ?? betterAuthUrl,
  BETTER_AUTH_AUDIENCE: optionalUrl("BETTER_AUTH_AUDIENCE", process.env.BETTER_AUTH_AUDIENCE) ?? betterAuthUrl,
};

export const isProduction = env.NODE_ENV === "production";
