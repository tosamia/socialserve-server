import { Router } from "express";
import { verifyJWT } from "../middlewares/verifyJWT";
import {
  createEventController,
  deleteEventController,
  getEventByIdController,
  getJoinedEventsController,
  getLatestUpcomingEventsController,
  getMyEventsController,
  getUpcomingEventsController,
  joinEventController,
  updateEventController,
} from "../controllers/event.controller";

export const eventRouter = Router();

// Public event endpoints (Phase 1)
// Specific routes are declared before /:id to avoid conflicts.
eventRouter.get("/", getUpcomingEventsController); // GET /api/v1/events
eventRouter.get("/latest", getLatestUpcomingEventsController); // GET /api/v1/events/latest
// Plan-compatible aliases:
eventRouter.get("/upcoming", getUpcomingEventsController);
eventRouter.get("/upcoming/latest", getLatestUpcomingEventsController);

// Protected endpoints (Phase 2) - require verified JWT.
eventRouter.post("/", verifyJWT, createEventController);
eventRouter.get("/joined/me", verifyJWT, getJoinedEventsController);
eventRouter.get("/my-events", verifyJWT, getMyEventsController);
eventRouter.post("/:id/join", verifyJWT, joinEventController);
eventRouter.patch("/:id", verifyJWT, updateEventController);
eventRouter.delete("/:id", verifyJWT, deleteEventController);

// Public event details (must remain after specific routes like /joined/me, /my-events, /latest).
eventRouter.get("/:id", getEventByIdController);
