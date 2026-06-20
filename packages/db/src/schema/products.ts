import { pgTable, uuid, varchar, timestamp, bigint, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    shopifyProductId: varchar("shopify_product_id", { length: 255 }).notNull(),
    title: varchar("title", { length: 512 }).notNull(),
    status: varchar("status", { length: 50 }).notNull().default("active"),
    vendor: varchar("vendor", { length: 255 }),
    productType: varchar("product_type", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("products_org_shopify_idx").on(table.orgId, table.shopifyProductId),
  ]
);
