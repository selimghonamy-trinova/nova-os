import { pgTable, uuid, timestamp } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { adCampaigns } from "./ad-campaigns.js";
import { products } from "./products.js";

export const campaignProductMappings = pgTable("campaign_product_mappings", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id),
  campaignId: uuid("campaign_id").notNull().references(() => adCampaigns.id),
  productId: uuid("product_id").notNull().references(() => products.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
