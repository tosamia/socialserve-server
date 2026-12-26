import mongoose, { HydratedDocument, InferSchemaType, Model, Schema } from "mongoose";
import { EVENT_TYPES } from "../types/event";

const httpUrlPattern = /^https?:\/\/.+/i;

const eventRegistrationSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: [true, "Event ID is required"],
    },
    userId: {
      type: String,
      required: [true, "User ID is required"],
      trim: true,
    },
    userEmail: {
      type: String,
      required: [true, "User email is required"],
      trim: true,
      lowercase: true,
    },
    userName: {
      type: String,
      trim: true,
    },
    userImage: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) => !value || httpUrlPattern.test(value),
        message: "User image must be a valid http/https URL",
      },
    },

    // Snapshot fields so "Joined Events" can display event info even if the event changes later.
    eventTitle: {
      type: String,
      required: [true, "Event title snapshot is required"],
      trim: true,
    },
    eventDate: {
      type: Date,
      required: [true, "Event date snapshot is required"],
      validate: {
        validator: (value: Date) => value instanceof Date && !Number.isNaN(value.getTime()),
        message: "Event date snapshot must be a valid date",
      },
    },
    eventLocation: {
      type: String,
      required: [true, "Event location snapshot is required"],
      trim: true,
    },
    eventType: {
      type: String,
      required: [true, "Event type snapshot is required"],
      enum: {
        values: EVENT_TYPES,
        message: "Event type snapshot must be one of the allowed values",
      },
      trim: true,
    },
    thumbnailUrl: {
      type: String,
      required: [true, "Thumbnail URL snapshot is required"],
      trim: true,
      match: [httpUrlPattern, "Thumbnail URL snapshot must be a valid http/https URL"],
    },

    status: {
      type: String,
      enum: ["joined", "cancelled"],
      default: "joined",
    },
    joinedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt (Date) automatically
    versionKey: false,
    collection: "event_registrations", // explicit to match DATABASE_SCHEMA.md
  }
);

// REQUIRED: prevents the same user from joining the same event twice.
eventRegistrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });
// Supports "Joined Events" page: find by user and sort by event date.
eventRegistrationSchema.index({ userId: 1, eventDate: 1 });
// Supports lookups/counts by event (and cleanup when an event is deleted).
eventRegistrationSchema.index({ eventId: 1 });

export type EventRegistration = InferSchemaType<typeof eventRegistrationSchema>;
export type EventRegistrationDocument = HydratedDocument<EventRegistration>;

export const EventRegistrationModel: Model<EventRegistration> =
  (mongoose.models.EventRegistration as Model<EventRegistration>) ||
  mongoose.model<EventRegistration>("EventRegistration", eventRegistrationSchema);
