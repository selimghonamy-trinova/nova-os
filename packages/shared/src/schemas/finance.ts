import { z } from "zod";

export const dateRangeParamsSchema = z.object({
  from: z.string().date(),
  to: z.string().date(),
});

export type DateRangeParams = z.infer<typeof dateRangeParamsSchema>;
