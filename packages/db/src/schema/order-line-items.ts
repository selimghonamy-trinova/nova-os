import { pgTable, uuid, varchar, integer, numeric, index } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { orders } from "./orders.js";
import { variants } from "./variants.js";

export const orderLineItems = pgTable(
  "order_line_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    variantId: uuid("variant_id").references(() => variants.id),
    shopifyLineItemId: varchar("shopify_line_item_id", { length: 255 }).notNull(),
    title: varchar("title", { length: 512 }).notNull(),
    sku: varchar("sku", { length: 255 }),
    quantity: integer("quantity").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    totalDiscount: numeric("total_discount", { precision: 12, scale: 2 }).notNull().default("0"),
    totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [index("line_items_order_idx").on(table.orderId)]
);
