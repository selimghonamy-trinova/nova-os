import { pgTable, uuid, date, numeric, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const dailyMetrics = pgTable(
  "daily_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    date: date("date").notNull(),
    totalOrders: numeric("total_orders", { precision: 10, scale: 0 }).notNull().default("0"),
    totalRevenue: numeric("total_revenue", { precision: 14, scale: 2 }).notNull().default("0"),
    totalCogs: numeric("total_cogs", { precision: 14, scale: 2 }).notNull().default("0"),
    totalShippingCost: numeric("total_shipping_cost", { precision: 14, scale: 2 }).notNull().default("0"),
    totalAdSpend: numeric("total_ad_spend", { precision: 14, scale: 2 }).notNull().default("0"),
    grossProfit: numeric("gross_profit", { precision: 14, scale: 2 }).notNull().default("0"),
    netProfit: numeric("net_profit", { precision: 14, scale: 2 }).notNull().default("0"),
    avgOrderValue: numeric("avg_order_value", { precision: 12, scale: 2 }).notNull().default("0"),
    returnRate: numeric("return_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    deliverySuccessRate: numeric("delivery_success_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    codCollectionRate: numeric("cod_collection_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("daily_metrics_org_date_idx").on(table.orgId, table.date),
  ]
);
