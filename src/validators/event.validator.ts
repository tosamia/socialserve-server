import mongoose from "mongoose";
import { z } from "zod";
import { EVENT_TYPES } from "../types/event";

const httpUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((val) => /^https?:\/\//i.test(val), {
    message: "URL must start with http:// or https://",
  });

const futureDateSchema = z
  .string()
  .trim()
  .min(1, "Event date is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Event date must be a valid date",
  })
  .refine((val) => new Date(val).getTime() > Date.now(), {
    message: "Event date must be in the future",
  })
  .transform((val) => new Date(val));

const eventTypeSchema = z.enum(EVENT_TYPES, {
  message: "Event type must be one of the allowed values",
});

export const createEventSchema = z
  .object({
    title: z.string().trim().min(5, "Title must be at least 5 characters").max(120, "Title must be at most 120 characters"),
    description: z
      .string()
      .trim()
      .min(20, "Description must be at least 20 characters")
      .max(3000, "Description must be at most 3000 characters"),
    eventType: eventTypeSchema,
    thumbnailUrl: httpUrlSchema,
    location: z
      .string()
      .trim()
      .min(3, "Location must be at least 3 characters")
      .max(200, "Location must be at most 200 characters"),
    eventDate: futureDateSchema,
  })
  .strict();

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(5, "Title must be at least 5 characters").max(120, "Title must be at most 120 characters").optional(),
    description: z
      .string()
      .trim()
      .min(20, "Description must be at least 20 characters")
      .max(3000, "Description must be at most 3000 characters")
      .optional(),
    eventType: eventTypeSchema.optional(),
    thumbnailUrl: httpUrlSchema.optional(),
    location: z
      .string()
      .trim()
      .min(3, "Location must be at least 3 characters")
      .max(200, "Location must be at most 200 characters")
      .optional(),
    eventDate: futureDateSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const eventIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid event id",
  }),
});

export const upcomingEventsQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  type: eventTypeSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const latestEventsQuerySchema = z.object({
  // Optional but validated; assignment requires returning 6
  limit: z.coerce.number().int().min(1).max(6).default(6).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type UpcomingEventsQuery = z.infer<typeof upcomingEventsQuerySchema>;
