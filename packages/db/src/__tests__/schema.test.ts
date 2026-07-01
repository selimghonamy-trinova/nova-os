import { describe, it, expect } from "vitest";
import { getTableName } from "drizzle-orm";
import {
  organizations,
  users,
  products,
  variants,
  costInputs,
  orders,
  orderLineItems,
  refundsReturns,
  shipments,
  adCampaigns,
  adInsights,
  dailyMetrics,
  syncLog,
  expenses,
  employees,
  campaignProductMappings,
} from "../schema/index.js";

const ALL_TABLES = [
  { table: organizations, name: "organizations" },
  { table: users, name: "users" },
  { table: products, name: "products" },
  { table: variants, name: "variants" },
  { table: costInputs, name: "cost_inputs" },
  { table: orders, name: "orders" },
  { table: orderLineItems, name: "order_line_items" },
  { table: refundsReturns, name: "refunds_returns" },
  { table: shipments, name: "shipments" },
  { table: adCampaigns, name: "ad_campaigns" },
  { table: adInsights, name: "ad_insights" },
  { table: dailyMetrics, name: "daily_metrics" },
  { table: syncLog, name: "sync_log" },
  { table: expenses, name: "expenses" },
  { table: employees, name: "employees" },
  { table: campaignProductMappings, name: "campaign_product_mappings" },
];

describe("database schema", () => {
  it("exports all 16 tables", () => {
    expect(ALL_TABLES).toHaveLength(16);
  });

  for (const { table, name } of ALL_TABLES) {
    it(`${name} table has correct SQL name`, () => {
      expect(getTableName(table)).toBe(name);
    });
  }

  it("all data tables (except organizations) have org_id column", () => {
    const dataTables = ALL_TABLES.filter((t) => t.name !== "organizations");
    for (const { table, name } of dataTables) {
      const columns = Object.keys(table);
      expect(columns, `${name} missing orgId`).toContain("orgId");
    }
  });

  it("org_status enum includes onboarding", () => {
    expect(organizations.status.enumValues).toContain("onboarding");
  });

  it("users table has firstName and lastName columns", () => {
    const columns = Object.keys(users);
    expect(columns).toContain("firstName");
    expect(columns).toContain("lastName");
  });
});
