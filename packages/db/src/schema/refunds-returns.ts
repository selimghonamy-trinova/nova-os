import { pgTable, uuid, varchar, numeric, timestamp } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { orders } from "./orders.js";

export const refundsReturns = pgTable("refunds_returns", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  shopifyRefundId: varchar("shopify_refund_id", { length: 255 }).notNull(),
  reason: varchar("reason", { length: 512 }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  status: varchar("status", { length: 50 }).notNull(),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
