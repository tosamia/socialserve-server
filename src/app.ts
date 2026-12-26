import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { getAuth } from "./config/auth";
import { env } from "./config/env";
import { healthRouter } from "./routes/health.routes";
import { eventRouter } from "./routes/event.routes";
import { notFound } from "./middlewares/notFound";
import { errorHandler } from "./middlewares/errorHandler";

export const app = express();

app.disable("x-powered-by");

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (no Origin header) and allowed frontend origins.
      if (!origin || env.CLIENT_URLS.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Public capability flag so the Vercel frontend can enable Google sign-in based
// on the server's actual BetterAuth configuration (no secrets exposed).
app.get("/api/auth/providers", (_req, res) => {
  res.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  });
});

// BetterAuth must be mounted before express.json() so it receives the raw request
// body (and can read/set cookies). Mounted here on the Express service that has
// the verified Atlas connection; Vercel proxies /api/auth/* to this path.
const authHandler = toNodeHandler({
  handler: (request: Request) => getAuth().handler(request),
});

app.all("/api/auth/*", (req, res, next) => {
  if (mongoose.connection.readyState !== 1 || !env.BETTER_AUTH_SECRET) {
    res.status(503).json({
      success: false,
      message: "Authentication is temporarily unavailable (database or BETTER_AUTH_SECRET missing).",
    });
    return;
  }
  next();
}, authHandler);

app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SocialServe API is running",
    data: { docs: "/api/v1/health" },
  });
});

app.use("/api/v1/health", healthRouter);
app.use("/api/v1/events", eventRouter);

app.use(notFound);
app.use(errorHandler);
