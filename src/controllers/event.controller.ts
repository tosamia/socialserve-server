import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { parseWithSchema } from "../validators/validate";
import {
  createEventSchema,
  eventIdParamSchema,
  latestEventsQuerySchema,
  upcomingEventsQuerySchema,
  updateEventSchema,
} from "../validators/event.validator";
import {
  createEvent,
  deleteEventById,
  getEventById,
  getJoinedEventsForUser,
  getLatestUpcomingEvents,
  getMyEventsForUser,
  getUpcomingEvents,
  joinEvent,
  updateEventById,
} from "../services/event.service";

function getAuthUser(req: { user?: { id: string; email?: string; name?: string; image?: string | null } }) {
  if (!req.user) {
    throw new ApiError(401, "Unauthorized: authentication required");
  }
  return req.user;
}

export const getUpcomingEventsController = asyncHandler(async (req, res) => {
  const query = parseWithSchema(upcomingEventsQuerySchema, req.query);
  const result = await getUpcomingEvents(query);

  res.status(200).json({
    success: true,
    message: "Upcoming events retrieved successfully",
    data: result.events,
    meta: result.meta,
  });
});

export const getLatestUpcomingEventsController = asyncHandler(async (req, res) => {
  // Validate (even if optional) to reject bad query values clearly.
  parseWithSchema(latestEventsQuerySchema, req.query);
  const events = await getLatestUpcomingEvents();

  res.status(200).json({
    success: true,
    message: "Latest upcoming events retrieved successfully",
    data: events,
  });
});

export const getEventByIdController = asyncHandler(async (req, res) => {
  const { id } = parseWithSchema(eventIdParamSchema, req.params);
  const event = await getEventById(id);

  res.status(200).json({
    success: true,
    message: "Event retrieved successfully",
    data: event,
  });
});

export const createEventController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const input = parseWithSchema(createEventSchema, req.body);
  const event = await createEvent(input, user);

  res.status(201).json({
    success: true,
    message: "Event created successfully",
    data: event,
  });
});

export const updateEventController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const { id } = parseWithSchema(eventIdParamSchema, req.params);
  const input = parseWithSchema(updateEventSchema, req.body);
  const event = await updateEventById(id, input, user);

  res.status(200).json({
    success: true,
    message: "Event updated successfully",
    data: event,
  });
});

export const deleteEventController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const { id } = parseWithSchema(eventIdParamSchema, req.params);
  const result = await deleteEventById(id, user);

  res.status(200).json({
    success: true,
    message: "Event deleted successfully",
    data: result,
  });
});

export const joinEventController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const { id } = parseWithSchema(eventIdParamSchema, req.params);
  const registration = await joinEvent(id, user);

  res.status(201).json({
    success: true,
    message: "You have joined this event successfully",
    data: registration,
  });
});

export const getJoinedEventsController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const registrations = await getJoinedEventsForUser(user.id);

  res.status(200).json({
    success: true,
    message: "Joined events retrieved successfully",
    data: registrations,
  });
});

export const getMyEventsController = asyncHandler(async (req, res) => {
  const user = getAuthUser(req);
  const events = await getMyEventsForUser(user.id);

  res.status(200).json({
    success: true,
    message: "Your events retrieved successfully",
    data: events,
  });
});
