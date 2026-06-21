import { pgTable, uuid, varchar, text, timestamp, numeric, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    shopifyOrderId: varchar("shopify_order_id", { length: 255 }).notNull(),
    orderNumber: varchar("order_number", { length: 100 }).notNull(),
    status: varchar("status", { length: 50 }).notNull(),
    financialStatus: varchar("financial_status", { length: 50 }).notNull(),
    fulfillmentStatus: varchar("fulfillment_status", { length: 50 }),
    customerName: varchar("customer_name", { length: 255 }),
    customerEmail: varchar("customer_email", { length: 255 }),
    customerPhone: varchar("customer_phone", { length: 50 }),
    totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
    subtotalPrice: numeric("subtotal_price", { precision: 12, scale: 2 }).notNull(),
    totalDiscounts: numeric("total_discounts", { precision: 12, scale: 2 }).notNull().default("0"),
    totalShipping: numeric("total_shipping", { precision: 12, scale: 2 }).notNull().default("0"),
    currency: varchar("currency", { length: 3 }).notNull().default("EGP"),
    notes: text("notes"),
    tags: varchar("tags", { length: 1000 }),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    novaOsNumber: integer("nova_os_number").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("orders_org_shopify_idx").on(table.orgId, table.shopifyOrderId),
    index("orders_org_placed_idx").on(table.orgId, table.placedAt),
  ]
);
