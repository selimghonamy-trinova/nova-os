import { pgTable, uuid, varchar, timestamp, numeric, integer, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { products } from "./products.js";

export const variants = pgTable(
  "variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    shopifyVariantId: varchar("shopify_variant_id", { length: 255 }).notNull(),
    sku: varchar("sku", { length: 255 }),
    title: varchar("title", { length: 512 }).notNull(),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    compareAtPrice: numeric("compare_at_price", { precision: 12, scale: 2 }),
    inventoryQuantity: integer("inventory_quantity").notNull().default(0),
    barcode: varchar("barcode", { length: 255 }),
  },
  (table) => [
    uniqueIndex("variants_org_shopify_idx").on(table.orgId, table.shopifyVariantId),
  ]
);
