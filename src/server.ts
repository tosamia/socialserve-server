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

  // Render (and other container platforms) route public traffic over IPv4 to the
  // container's unspecified address. Binding explicitly to 0.0.0.0 avoids an
  // IPv6-only `::` bind, which causes 502 Bad Gateway from the platform proxy.
  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`[server] SocialServe API listening on http://0.0.0.0:${env.PORT}`);
    console.log(`[server] Health: http://0.0.0.0:${env.PORT}/api/v1/health`);
  });

  // Avoid intermittent Render 502s from proxy keep-alive races.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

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
