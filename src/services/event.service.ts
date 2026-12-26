import mongoose, { QueryFilter } from "mongoose";
import { EventModel, Event } from "../models/Event";
import { EventRegistrationModel } from "../models/EventRegistration";
import { ApiError } from "../utils/ApiError";
import type { CreateEventInput, UpcomingEventsQuery, UpdateEventInput } from "../validators/event.validator";

type AuthUser = {
  id: string;
  email?: string;
  name?: string;
  image?: string | null;
};

function requireVerifiedEmail(user: AuthUser): string {
  if (!user.email) {
    throw new ApiError(401, "Unauthorized: verified email is required for this action");
  }
  return user.email;
}

function assertEventOwner(event: { creatorId: string }, userId: string) {
  if (event.creatorId !== userId) {
    throw new ApiError(403, "Forbidden: you can only modify your own events");
  }
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("transaction numbers are only allowed") ||
    msg.includes("replica set") ||
    (msg.includes("transaction") && msg.includes("not supported")) ||
    (msg.includes("retryable writes") && msg.includes("does not support"))
  );
}

export async function getUpcomingEvents(query: UpcomingEventsQuery) {
  const { page, limit, search, type } = query;
  const now = new Date();

  const filter: QueryFilter<Event> = {
    eventDate: { $gte: now },
  };

  if (type) {
    filter.eventType = type;
  }

  if (search) {
    // Case-insensitive title search. Escape regex specials to avoid unexpected patterns.
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.title = { $regex: escaped, $options: "i" };
  }

  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    EventModel.find(filter).sort({ eventDate: 1 }).skip(skip).limit(limit).lean(),
    EventModel.countDocuments(filter),
  ]);

  return {
    events,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getLatestUpcomingEvents() {
  const now = new Date();

  // Assignment requires: upcoming only, recently created, and .limit(6)
  const events = await EventModel.find({ eventDate: { $gte: now } })
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();

  return events;
}

export async function getEventById(id: string) {
  const event = await EventModel.findById(id).lean();
  if (!event) {
    throw new ApiError(404, "Event not found");
  }
  return event;
}

export async function createEvent(input: CreateEventInput, user: AuthUser) {
  const creatorEmail = requireVerifiedEmail(user);

  // creatorId/creatorEmail come from verified JWT identity only.
  const event = await EventModel.create({
    ...input,
    creatorId: user.id,
    creatorEmail,
    creatorName: user.name,
    creatorImage: user.image ?? null,
  });

  return event.toObject();
}

export async function updateEventById(id: string, input: UpdateEventInput, user: AuthUser) {
  const event = await EventModel.findById(id);
  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  assertEventOwner(event, user.id);

  // Only allow editable fields. creatorId/creatorEmail are never changed.
  const updatableFields: (keyof UpdateEventInput)[] = [
    "title",
    "description",
    "eventType",
    "thumbnailUrl",
    "location",
    "eventDate",
  ];

  for (const field of updatableFields) {
    if (input[field] !== undefined) {
      (event as unknown as Record<string, unknown>)[field] = input[field];
    }
  }

  // save() runs Mongoose schema validators (including future eventDate validation).
  await event.save();
  return event.toObject();
}

export async function deleteEventById(id: string, user: AuthUser) {
  const event = await EventModel.findById(id).lean();
  if (!event) {
    throw new ApiError(404, "Event not found");
  }
  assertEventOwner(event, user.id);

  const session = await mongoose.startSession();
  try {
    let usedTransaction = true;
    try {
      await session.withTransaction(async () => {
        await EventRegistrationModel.deleteMany({ eventId: event._id }, { session });
        const result = await EventModel.deleteOne({ _id: event._id }, { session });
        if (result.deletedCount === 0) {
          throw new ApiError(404, "Event not found");
        }
      });
    } catch (txError) {
      if (!isTransactionUnsupportedError(txError)) {
        throw txError;
      }
      // Fallback for standalone MongoDB (no transactions): delete registrations first
      // to avoid orphaned registrations. Limitation: if event deletion fails after
      // registrations are removed, registrations are lost but the event remains (retry is safe).
      usedTransaction = false;
      await EventRegistrationModel.deleteMany({ eventId: event._id });
      const result = await EventModel.deleteOne({ _id: event._id });
      if (result.deletedCount === 0) {
        throw new ApiError(404, "Event not found");
      }
    }

    return { deletedEventId: id, usedTransaction };
  } finally {
    await session.endSession();
  }
}

export async function joinEvent(eventId: string, user: AuthUser) {
  const userEmail = requireVerifiedEmail(user);

  const event = await EventModel.findById(eventId).lean();
  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  if (new Date(event.eventDate).getTime() <= Date.now()) {
    throw new ApiError(400, "Cannot join a past event");
  }

  try {
    const registration = await EventRegistrationModel.create({
      eventId: event._id,
      userId: user.id,
      userEmail,
      userName: user.name,
      userImage: user.image ?? null,
      // Event snapshot fields (per schema/plan) for joined-events display.
      eventTitle: event.title,
      eventDate: event.eventDate,
      eventLocation: event.location,
      eventType: event.eventType,
      thumbnailUrl: event.thumbnailUrl,
      status: "joined",
      joinedAt: new Date(),
    });

    return registration.toObject();
  } catch (error) {
    // Unique index {eventId,userId} prevents duplicates; handle race condition too.
    if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
      throw new ApiError(409, "You have already joined this event");
    }
    throw error;
  }
}

export async function getJoinedEventsForUser(userId: string) {
  // Only current user's registrations. Sorted by eventDate ascending as required.
  return EventRegistrationModel.find({ userId, status: "joined" }).sort({ eventDate: 1 }).lean();
}

export async function getMyEventsForUser(userId: string) {
  // Only events created by the current verified user. Sorted consistently by eventDate.
  return EventModel.find({ creatorId: userId }).sort({ eventDate: -1, createdAt: -1 }).lean();
}
