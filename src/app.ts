import cors from "cors";
import express from "express";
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
