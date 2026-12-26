import { Router } from "express";
import { getDbState } from "../config/db";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const db = getDbState();
  const ok = !db.configured || db.connected;

  res.status(ok ? 200 : 503).json({
    success: ok,
    message: ok ? "API is healthy" : "API is running but database is not connected",
    data: {
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      db,
    },
  });
});
