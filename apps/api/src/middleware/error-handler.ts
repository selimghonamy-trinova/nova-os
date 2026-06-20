import type { ErrorHandler } from "hono";

export const errorHandler: ErrorHandler = (err, c) => {
  const correlationId = crypto.randomUUID();
  console.error(JSON.stringify({ correlationId, error: err.message, stack: err.stack }));

  return c.json(
    { error: "Internal Server Error", message: "An unexpected error occurred", correlationId },
    500
  );
};
