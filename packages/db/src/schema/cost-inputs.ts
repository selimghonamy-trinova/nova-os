import { pgTable, uuid, numeric, date, timestamp } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { variants } from "./variants.js";

export const costInputs = pgTable("cost_inputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  variantId: uuid("variant_id")
    .notNull()
    .references(() => variants.id),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }).notNull(),
  shippingCost: numeric("shipping_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  packagingCost: numeric("packaging_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  effectiveDate: date("effective_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
