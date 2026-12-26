import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError";
import { env } from "../config/env";

type MongooseLikeError = Error & {
  code?: number;
  keyValue?: Record<string, unknown>;
  errors?: Record<string, { message: string }>;
};

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  let statusCode = 500;
  let message = "Internal server error";
  let errors: Array<{ field?: string; message: string }> | undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof Error) {
    const mongooseErr = err as MongooseLikeError;

    // Mongoose invalid ObjectId / cast error
    if (mongooseErr.name === "CastError") {
      statusCode = 400;
      message = "Invalid request parameter";
    }

    // Mongoose validation error
    if (mongooseErr.name === "ValidationError" && mongooseErr.errors) {
      statusCode = 400;
      message = "Validation failed";
      errors = Object.entries(mongooseErr.errors).map(([field, value]) => ({
        field,
        message: value.message,
      }));
    }

    // Mongo duplicate key error
    if (mongooseErr.code === 11000) {
      statusCode = 409;
      const fields = Object.keys(mongooseErr.keyValue ?? {});
      message = fields.length
        ? `Duplicate value for: ${fields.join(", ")}`
        : "Duplicate value";
    }

    // DB unavailable / buffering disabled (e.g. missing MONGODB_URI or connection down)
    const msgLower = mongooseErr.message.toLowerCase();
    if (
      mongooseErr.name === "MongooseServerSelectionError" ||
      mongooseErr.name === "MongoNetworkError" ||
      msgLower.includes("buffering timed out") ||
      (msgLower.includes("buffer commands") && msgLower.includes("disabled")) ||
      msgLower.includes("before initial connection is complete")
    ) {
      statusCode = 503;
      message = "Database is not available. Please try again later.";
    }

    // Keep unexpected errors generic in production
    if (statusCode === 500 && env.NODE_ENV !== "production") {
      message = mongooseErr.message || message;
    }
  }

  const payload: {
    success: false;
    message: string;
    errors?: Array<{ field?: string; message: string }>;
    stack?: string;
  } = {
    success: false,
    message,
  };

  if (errors?.length) payload.errors = errors;
  if (env.NODE_ENV !== "production" && err instanceof Error && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
