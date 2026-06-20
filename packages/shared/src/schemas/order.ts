import { z } from "zod";

export const orderListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.string().optional(),
  financialStatus: z.string().optional(),
  fulfillmentStatus: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(["placed_at", "total_price", "order_number"]).default("placed_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

export type OrderListParams = z.infer<typeof orderListParamsSchema>;
