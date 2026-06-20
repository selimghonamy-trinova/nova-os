import { pgTable, uuid, date, numeric, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { adCampaigns } from "./ad-campaigns.js";

export const adInsights = pgTable(
  "ad_insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => adCampaigns.id),
    date: date("date").notNull(),
    impressions: integer("impressions").notNull().default(0),
    clicks: integer("clicks").notNull().default(0),
    spend: numeric("spend", { precision: 12, scale: 2 }).notNull().default("0"),
    cpc: numeric("cpc", { precision: 12, scale: 4 }),
    cpm: numeric("cpm", { precision: 12, scale: 4 }),
    ctr: numeric("ctr", { precision: 8, scale: 4 }),
    purchases: integer("purchases").notNull().default(0),
    purchaseValue: numeric("purchase_value", { precision: 12, scale: 2 }).notNull().default("0"),
    roas: numeric("roas", { precision: 8, scale: 4 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("insights_org_date_campaign_idx").on(table.orgId, table.date, table.campaignId),
  ]
);
