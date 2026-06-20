import { z } from "zod";
import { SHIPMENT_STATUSES } from "../enums.js";

export const shipmentListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(SHIPMENT_STATUSES).optional(),
  search: z.string().optional(),
  sortBy: z.enum(["created_at", "status", "cod_amount"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ShipmentListParams = z.infer<typeof shipmentListParamsSchema>;
