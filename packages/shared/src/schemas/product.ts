import { z } from "zod";

export const productListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(["title", "created_at", "inventory_quantity"]).default("title"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ProductListParams = z.infer<typeof productListParamsSchema>;

export const costInputCreateSchema = z.object({
  variantId: z.string().uuid(),
  unitCost: z.coerce.number().nonnegative(),
  shippingCost: z.coerce.number().nonnegative().default(0),
  packagingCost: z.coerce.number().nonnegative().default(0),
  effectiveDate: z.string().date(),
});

export type CostInputCreate = z.infer<typeof costInputCreateSchema>;
