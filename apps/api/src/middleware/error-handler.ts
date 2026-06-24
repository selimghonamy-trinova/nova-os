import type { ErrorHandler } from "hono";

export const errorHandler: ErrorHandler = (err, c) => {
  const correlationId = crypto.randomUUID();

  if (err.name === "ZodError") {
    return c.json({ error: "Validation Error", message: "Invalid request parameters", correlationId }, 400);
  }

  console.error(JSON.stringify({ correlationId, error: err.message, stack: err.stack }));

  return c.json(
    { error: "Internal Server Error", message: "An unexpected error occurred", correlationId },
    500
  );
};
