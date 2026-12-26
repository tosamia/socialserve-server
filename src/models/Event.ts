import mongoose, { HydratedDocument, InferSchemaType, Model, Schema } from "mongoose";
import { EVENT_TYPES } from "../types/event";

const httpUrlPattern = /^https?:\/\/.+/i;

const eventSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [5, "Title must be at least 5 characters"],
      maxlength: [120, "Title must be at most 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [20, "Description must be at least 20 characters"],
      maxlength: [3000, "Description must be at most 3000 characters"],
    },
    eventType: {
      type: String,
      required: [true, "Event type is required"],
      enum: {
        values: EVENT_TYPES,
        message: "Event type must be one of the allowed values",
      },
      trim: true,
    },
    thumbnailUrl: {
      type: String,
      required: [true, "Thumbnail URL is required"],
      trim: true,
      match: [httpUrlPattern, "Thumbnail URL must be a valid http/https URL"],
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
      minlength: [3, "Location must be at least 3 characters"],
      maxlength: [200, "Location must be at most 200 characters"],
    },
    eventDate: {
      type: Date,
      required: [true, "Event date is required"],
      validate: {
        validator: (value: Date) =>
          value instanceof Date && !Number.isNaN(value.getTime()) && value.getTime() > Date.now(),
        message: "Event date must be a valid future date",
      },
    },
    creatorId: {
      type: String,
      required: [true, "Creator ID is required"],
      trim: true,
    },
    creatorEmail: {
      type: String,
      required: [true, "Creator email is required"],
      trim: true,
      lowercase: true,
    },
    creatorName: {
      type: String,
      trim: true,
    },
    creatorImage: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) => !value || httpUrlPattern.test(value),
        message: "Creator image must be a valid http/https URL",
      },
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt (Date) automatically
    versionKey: false,
    collection: "events", // explicit to match DATABASE_SCHEMA.md
  }
);

// Required for upcoming-event queries (and sorting by soonest upcoming).
eventSchema.index({ eventDate: 1 });
// Supports "latest upcoming events": filter upcoming + sort by newest created.
eventSchema.index({ eventDate: 1, createdAt: -1 });
// Supports "Manage Events": events created by a user, sorted by event date.
eventSchema.index({ creatorId: 1, eventDate: -1 });
// Optional but useful for filtering upcoming events by type.
eventSchema.index({ eventType: 1, eventDate: 1 });

export type Event = InferSchemaType<typeof eventSchema>;
export type EventDocument = HydratedDocument<Event>;

export const EventModel: Model<Event> =
  (mongoose.models.Event as Model<Event>) || mongoose.model<Event>("Event", eventSchema);
