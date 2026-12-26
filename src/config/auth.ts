import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import mongoose from "mongoose";
import { env } from "./env";

// BetterAuth runs on this Express server so Atlas is reached only from Render's
// allowlisted outbound IPs. The Vercel app proxies /api/auth/* to this server
// and keeps the browser on a single origin for cookies and OAuth callbacks.
const baseURL = env.BETTER_AUTH_URL || "http://localhost:3000";
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

// Multi-document transactions require a replica set / Atlas, not standalone MongoDB.
const supportsTransactions = Boolean(
  env.MONGODB_URI &&
    (env.MONGODB_URI.startsWith("mongodb+srv://") || /[?&]replicaSet=/i.test(env.MONGODB_URI))
);

function createAuth() {
  if (!env.BETTER_AUTH_SECRET) {
    throw new Error("BETTER_AUTH_SECRET is required on the Express server to run BetterAuth.");
  }

  // Reuse the existing Mongoose MongoClient (same connection to SocialServeNew).
  const client = mongoose.connection.getClient();
  const db = client.db();

  return betterAuth({
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    // Exact origins only; baseURL is trusted automatically by BetterAuth.
    trustedOrigins: [baseURL, ...env.CLIENT_URLS],
    database: mongodbAdapter(db, {
      client,
      transaction: supportsTransactions,
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    socialProviders:
      googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          }
        : {},
    plugins: [
      jwt({
        jwt: {
          issuer: baseURL,
          audience: baseURL,
          expirationTime: "15m",
          // Minimal identity claims needed by the Express API.
          definePayload: ({ user }) => ({
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image ?? null,
          }),
        },
      }),
    ],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

let _auth: AuthInstance | undefined;

// Lazy init so the server can boot cleanly while DB connection is established.
export function getAuth(): AuthInstance {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("Authentication requires an active MongoDB connection.");
  }
  if (!_auth) _auth = createAuth();
  return _auth;
}
