import { app } from "./app";
import { connectDB, disconnectDB } from "./config/db";
import { env } from "./config/env";

async function start() {
  try {
    await connectDB();
  } catch (error) {
    // For local foundation setup we still boot the API so health/issues are visible.
    // In production, fail fast so the platform restarts with a clear error.
    console.error("[db] MongoDB connection failed:", error);
    if (env.NODE_ENV === "production") {
      process.exit(1);
    }
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[server] SocialServe API listening on http://localhost:${env.PORT}`);
    console.log(`[server] Health: http://localhost:${env.PORT}/api/v1/health`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[server] ${signal} received. Shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void start();
