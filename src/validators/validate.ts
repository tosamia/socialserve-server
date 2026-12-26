import { ZodError, ZodType } from "zod";
import { ApiError } from "../utils/ApiError";

export function formatZodError(error: ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || undefined,
    message: issue.message,
  }));
}

export function parseWithSchema<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(400, "Validation failed", formatZodError(result.error));
  }
  return result.data;
}
