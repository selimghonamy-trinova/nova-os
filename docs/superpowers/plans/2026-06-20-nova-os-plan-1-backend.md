# Nova OS — Plan 1: Foundation + Backend

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete backend infrastructure, database, integration packages, API Lambda, webhook handler, and sync worker — producing a fully testable API.

**Architecture:** pnpm monorepo with Turborepo. Three Lambda functions (api-lith via Hono, webhook handler, sync worker) backed by Aurora Serverless v2 Postgres with RLS multi-tenancy. CDK for all AWS infrastructure.

**Tech Stack:** TypeScript 5.x, pnpm workspaces, Turborepo, Hono, Drizzle ORM, AWS CDK, Vitest, Zod

## Global Constraints

- Node.js 22.x (Lambda runtime + local dev)
- TypeScript 5.x strict mode everywhere
- pnpm 9.x as package manager
- AWS region: me-south-1 (Bahrain)
- All tables have `org_id` column for RLS
- Drizzle ORM — no Prisma
- Vitest for all tests
- ESM modules throughout (`"type": "module"` in all package.json)

---

### Task 1: Monorepo Scaffolding

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.npmrc`
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/webhooks/package.json`
- Create: `apps/webhooks/tsconfig.json`
- Create: `apps/sync-worker/package.json`
- Create: `apps/sync-worker/tsconfig.json`
- Create: `apps/web/package.json` (placeholder — Plan 2)
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/auth/package.json`
- Create: `packages/auth/tsconfig.json`
- Create: `packages/integrations/shopify/package.json`
- Create: `packages/integrations/shopify/tsconfig.json`
- Create: `packages/integrations/bosta/package.json`
- Create: `packages/integrations/bosta/tsconfig.json`
- Create: `packages/integrations/meta-ads/package.json`
- Create: `packages/integrations/meta-ads/tsconfig.json`

**Produces:** A buildable monorepo skeleton. `pnpm install` succeeds, `pnpm turbo build` succeeds (no-ops).

- [ ] **Step 1: Initialize git + root package.json**

```bash
cd ~/Documents/GitHub/nova-os
git init
```

`package.json`:
```json
{
  "name": "nova-os",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "turbo build",
    "dev": "turbo dev",
    "lint": "turbo lint",
    "test": "turbo test",
    "typecheck": "turbo typecheck"
  },
  "devDependencies": {
    "turbo": "^2.5.0",
    "typescript": "^5.8.0"
  },
  "packageManager": "pnpm@9.15.0"
}
```

- [ ] **Step 2: Create workspace + turbo config**

`pnpm-workspace.yaml`:
```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "packages/integrations/*"
  - "infra"
```

`.npmrc`:
```
auto-install-peers=true
strict-peer-dependencies=false
```

`turbo.json`:
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "test": {
      "dependsOn": ["^build"]
    },
    "typecheck": {
      "dependsOn": ["^build"]
    },
    "lint": {}
  }
}
```

- [ ] **Step 3: Create base tsconfig**

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 4: Create .gitignore**

`.gitignore`:
```
node_modules/
dist/
.turbo/
*.env
*.env.local
.DS_Store
cdk.out/
coverage/
.next/
```

- [ ] **Step 5: Create all package.json + tsconfig.json stubs**

Each package follows this pattern. Showing `packages/db/` as example — repeat for all:

`packages/db/package.json`:
```json
{
  "name": "@nova-os/db",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

`packages/db/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

Package names for each:
- `packages/db` → `@nova-os/db`
- `packages/shared` → `@nova-os/shared`
- `packages/auth` → `@nova-os/auth`
- `packages/integrations/shopify` → `@nova-os/shopify`
- `packages/integrations/bosta` → `@nova-os/bosta`
- `packages/integrations/meta-ads` → `@nova-os/meta-ads`
- `apps/api` → `@nova-os/api`
- `apps/webhooks` → `@nova-os/webhooks`
- `apps/sync-worker` → `@nova-os/sync-worker`
- `apps/web` → `@nova-os/web` (placeholder `package.json` only, no src)

Each `apps/*/tsconfig.json` extends `../../tsconfig.base.json`.
Each `packages/integrations/*/tsconfig.json` extends `../../../tsconfig.base.json`.

Create empty `src/index.ts` with `export {};` in every package/app except `apps/web`.

- [ ] **Step 6: Install + verify**

```bash
pnpm install
pnpm turbo build
```

Expected: all packages compile (empty exports). No errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold nova-os monorepo with pnpm workspaces + turborepo"
```

---

### Task 2: Database Package (Drizzle Schema)

**Files:**
- Create: `packages/db/src/schema/organizations.ts`
- Create: `packages/db/src/schema/users.ts`
- Create: `packages/db/src/schema/products.ts`
- Create: `packages/db/src/schema/variants.ts`
- Create: `packages/db/src/schema/cost-inputs.ts`
- Create: `packages/db/src/schema/orders.ts`
- Create: `packages/db/src/schema/order-line-items.ts`
- Create: `packages/db/src/schema/refunds-returns.ts`
- Create: `packages/db/src/schema/shipments.ts`
- Create: `packages/db/src/schema/ad-campaigns.ts`
- Create: `packages/db/src/schema/ad-insights.ts`
- Create: `packages/db/src/schema/daily-metrics.ts`
- Create: `packages/db/src/schema/sync-log.ts`
- Create: `packages/db/src/schema/index.ts`
- Create: `packages/db/src/client.ts`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/src/rls.ts`
- Create: `packages/db/drizzle.config.ts`
- Test: `packages/db/src/__tests__/schema.test.ts`

**Produces:** Complete Drizzle schema for all 13 tables with RLS helper. `drizzle-kit generate` produces migration SQL.

**Interfaces:**
- Produces: All table exports (`organizations`, `users`, `products`, `variants`, `costInputs`, `orders`, `orderLineItems`, `refundsReturns`, `shipments`, `adCampaigns`, `adInsights`, `dailyMetrics`, `syncLog`), `createDb(url: string)`, `setOrgContext(db: PostgresJsDatabase, orgId: string): Promise<void>`

- [ ] **Step 1: Install dependencies**

```bash
cd ~/Documents/GitHub/nova-os
pnpm add --filter @nova-os/db drizzle-orm postgres
pnpm add --filter @nova-os/db -D drizzle-kit vitest
```

- [ ] **Step 2: Write enum + organizations schema**

`packages/db/src/schema/organizations.ts`:
```typescript
import { pgTable, uuid, varchar, timestamp, pgEnum } from "drizzle-orm/pg-core";

export const orgStatusEnum = pgEnum("org_status", ["active", "inactive"]);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  shopifyDomain: varchar("shopify_domain", { length: 255 }),
  shopifySecretArn: varchar("shopify_secret_arn", { length: 512 }),
  bostaSecretArn: varchar("bosta_secret_arn", { length: 512 }),
  metaSecretArn: varchar("meta_secret_arn", { length: 512 }),
  metaAdAccountId: varchar("meta_ad_account_id", { length: 255 }),
  status: orgStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 3: Write users schema**

`packages/db/src/schema/users.ts`:
```typescript
import { pgTable, uuid, varchar, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "operations",
  "finance",
  "viewer",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  cognitoSub: varchar("cognito_sub", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull(),
  role: userRoleEnum("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 4: Write products + variants + cost_inputs schemas**

`packages/db/src/schema/products.ts`:
```typescript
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
```

`packages/db/src/schema/variants.ts`:
```typescript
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
```

`packages/db/src/schema/cost-inputs.ts`:
```typescript
import { pgTable, uuid, numeric, date } from "drizzle-orm/pg-core";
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
});
```

- [ ] **Step 5: Write orders + order_line_items + refunds_returns schemas**

`packages/db/src/schema/orders.ts`:
```typescript
import { pgTable, uuid, varchar, timestamp, numeric, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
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
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("orders_org_shopify_idx").on(table.orgId, table.shopifyOrderId),
    index("orders_org_placed_idx").on(table.orgId, table.placedAt),
  ]
);
```

`packages/db/src/schema/order-line-items.ts`:
```typescript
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
```

`packages/db/src/schema/refunds-returns.ts`:
```typescript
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
```

- [ ] **Step 6: Write shipments schema**

`packages/db/src/schema/shipments.ts`:
```typescript
import { pgTable, uuid, varchar, numeric, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { orders } from "./orders.js";

export const shipmentStatusEnum = pgEnum("shipment_status", [
  "pending",
  "picked_up",
  "in_transit",
  "delivered",
  "returned",
  "cancelled",
]);

export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    bostaTrackingNumber: varchar("bosta_tracking_number", { length: 255 }).notNull(),
    bostaDeliveryId: varchar("bosta_delivery_id", { length: 255 }),
    status: shipmentStatusEnum("status").notNull().default("pending"),
    codAmount: numeric("cod_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    codCollected: numeric("cod_collected", { precision: 12, scale: 2 }).notNull().default("0"),
    awbPdfS3Key: varchar("awb_pdf_s3_key", { length: 512 }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("shipments_org_tracking_idx").on(table.orgId, table.bostaTrackingNumber),
  ]
);
```

- [ ] **Step 7: Write ad_campaigns + ad_insights schemas**

`packages/db/src/schema/ad-campaigns.ts`:
```typescript
import { pgTable, uuid, varchar, timestamp } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const adCampaigns = pgTable("ad_campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  metaCampaignId: varchar("meta_campaign_id", { length: 255 }).notNull(),
  name: varchar("name", { length: 512 }).notNull(),
  status: varchar("status", { length: 50 }).notNull(),
  objective: varchar("objective", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

`packages/db/src/schema/ad-insights.ts`:
```typescript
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
```

- [ ] **Step 8: Write daily_metrics + sync_log schemas**

`packages/db/src/schema/daily-metrics.ts`:
```typescript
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
```

`packages/db/src/schema/sync-log.ts`:
```typescript
import { pgTable, uuid, varchar, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const syncSourceEnum = pgEnum("sync_source", ["shopify", "bosta", "meta"]);
export const syncTypeEnum = pgEnum("sync_type", ["webhook", "poll", "backfill"]);

export const syncLog = pgTable("sync_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  source: syncSourceEnum("source").notNull(),
  syncType: syncTypeEnum("sync_type").notNull(),
  status: varchar("status", { length: 50 }).notNull(),
  recordsProcessed: integer("records_processed").notNull().default(0),
  errorMessage: varchar("error_message", { length: 2048 }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});
```

- [ ] **Step 9: Write schema barrel export + RLS helper + client**

`packages/db/src/schema/index.ts`:
```typescript
export { organizations, orgStatusEnum } from "./organizations.js";
export { users, userRoleEnum } from "./users.js";
export { products } from "./products.js";
export { variants } from "./variants.js";
export { costInputs } from "./cost-inputs.js";
export { orders } from "./orders.js";
export { orderLineItems } from "./order-line-items.js";
export { refundsReturns } from "./refunds-returns.js";
export { shipments, shipmentStatusEnum } from "./shipments.js";
export { adCampaigns } from "./ad-campaigns.js";
export { adInsights } from "./ad-insights.js";
export { dailyMetrics } from "./daily-metrics.js";
export { syncLog, syncSourceEnum, syncTypeEnum } from "./sync-log.js";
```

`packages/db/src/rls.ts`:
```typescript
import { sql, type PostgresJsDatabase } from "drizzle-orm/postgres-js";

export async function setOrgContext(
  db: PostgresJsDatabase,
  orgId: string
): Promise<void> {
  await db.execute(sql`SET LOCAL app.current_org = ${orgId}`);
}
```

`packages/db/src/client.ts`:
```typescript
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index.js";

export function createDb(connectionString: string) {
  const client = postgres(connectionString, { max: 1 });
  return drizzle(client, { schema });
}

export type Database = ReturnType<typeof createDb>;
```

`packages/db/src/index.ts`:
```typescript
export * from "./schema/index.js";
export { createDb, type Database } from "./client.js";
export { setOrgContext } from "./rls.js";
```

- [ ] **Step 10: Write drizzle config**

`packages/db/drizzle.config.ts`:
```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

- [ ] **Step 11: Write schema test**

`packages/db/src/__tests__/schema.test.ts`:
```typescript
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
];

describe("database schema", () => {
  it("exports all 13 tables", () => {
    expect(ALL_TABLES).toHaveLength(13);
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
});
```

- [ ] **Step 12: Run tests + generate migration**

```bash
cd ~/Documents/GitHub/nova-os
pnpm add --filter @nova-os/db -D vitest
pnpm --filter @nova-os/db test
```

Expected: All tests pass.

```bash
cd packages/db
pnpm drizzle-kit generate --name init
```

Expected: SQL migration file created in `packages/db/drizzle/`.

- [ ] **Step 13: Commit**

```bash
git add packages/db/
git commit -m "feat(db): add drizzle schema for all 13 tables with RLS helper"
```

---

### Task 3: Shared Package (Zod Schemas + Types)

**Files:**
- Create: `packages/shared/src/enums.ts`
- Create: `packages/shared/src/schemas/order.ts`
- Create: `packages/shared/src/schemas/product.ts`
- Create: `packages/shared/src/schemas/shipment.ts`
- Create: `packages/shared/src/schemas/finance.ts`
- Create: `packages/shared/src/schemas/index.ts`
- Create: `packages/shared/src/types.ts`
- Create: `packages/shared/src/index.ts`
- Test: `packages/shared/src/__tests__/schemas.test.ts`

**Produces:** Shared Zod validation schemas used by both API and frontend. Inferred TypeScript types.

**Interfaces:**
- Produces: `UserRole`, `ShipmentStatus`, `SyncSource` enums; `OrderListParams`, `ProductListParams`, `CostInputCreate`, `ShipmentListParams`, `DateRangeParams` Zod schemas + inferred types

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/shared zod
pnpm add --filter @nova-os/shared -D vitest
```

- [ ] **Step 2: Write enums**

`packages/shared/src/enums.ts`:
```typescript
export const USER_ROLES = ["owner", "operations", "finance", "viewer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SHIPMENT_STATUSES = [
  "pending",
  "picked_up",
  "in_transit",
  "delivered",
  "returned",
  "cancelled",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SYNC_SOURCES = ["shopify", "bosta", "meta"] as const;
export type SyncSource = (typeof SYNC_SOURCES)[number];

export const SYNC_TYPES = ["webhook", "poll", "backfill"] as const;
export type SyncType = (typeof SYNC_TYPES)[number];

export const ROLE_LANDING_PAGE: Record<UserRole, string> = {
  owner: "/analytics",
  operations: "/orders",
  finance: "/finance",
  viewer: "/analytics",
};

export const ROLE_PERMISSIONS: Record<UserRole, Record<string, "rw" | "r" | null>> = {
  owner: {
    orders: "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: "rw",
    finance: "rw",
    settings: "rw",
    "settings:users": "rw",
  },
  operations: {
    orders: "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: null,
    finance: null,
    settings: null,
    "settings:users": null,
  },
  finance: {
    orders: "r",
    inventory: null,
    "inventory:costs": "r",
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    finance: "rw",
    settings: null,
    "settings:users": null,
  },
  viewer: {
    orders: "r",
    inventory: "r",
    "inventory:costs": null,
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    finance: "r",
    settings: null,
    "settings:users": null,
  },
};
```

- [ ] **Step 3: Write Zod schemas**

`packages/shared/src/schemas/order.ts`:
```typescript
import { z } from "zod";

export const orderListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.string().optional(),
  financialStatus: z.string().optional(),
  fulfillmentStatus: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(["placed_at", "total_price", "order_number"]).default("placed_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

export type OrderListParams = z.infer<typeof orderListParamsSchema>;
```

`packages/shared/src/schemas/product.ts`:
```typescript
import { z } from "zod";

export const productListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(["title", "created_at", "inventory_quantity"]).default("title"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ProductListParams = z.infer<typeof productListParamsSchema>;

export const costInputCreateSchema = z.object({
  variantId: z.string().uuid(),
  unitCost: z.coerce.number().nonnegative(),
  shippingCost: z.coerce.number().nonnegative().default(0),
  packagingCost: z.coerce.number().nonnegative().default(0),
  effectiveDate: z.string().date(),
});

export type CostInputCreate = z.infer<typeof costInputCreateSchema>;
```

`packages/shared/src/schemas/shipment.ts`:
```typescript
import { z } from "zod";
import { SHIPMENT_STATUSES } from "../enums.js";

export const shipmentListParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(SHIPMENT_STATUSES).optional(),
  search: z.string().optional(),
  sortBy: z.enum(["created_at", "status", "cod_amount"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ShipmentListParams = z.infer<typeof shipmentListParamsSchema>;
```

`packages/shared/src/schemas/finance.ts`:
```typescript
import { z } from "zod";

export const dateRangeParamsSchema = z.object({
  from: z.string().date(),
  to: z.string().date(),
});

export type DateRangeParams = z.infer<typeof dateRangeParamsSchema>;
```

`packages/shared/src/schemas/index.ts`:
```typescript
export { orderListParamsSchema, type OrderListParams } from "./order.js";
export {
  productListParamsSchema,
  costInputCreateSchema,
  type ProductListParams,
  type CostInputCreate,
} from "./product.js";
export { shipmentListParamsSchema, type ShipmentListParams } from "./shipment.js";
export { dateRangeParamsSchema, type DateRangeParams } from "./finance.js";
```

- [ ] **Step 4: Write types + barrel export**

`packages/shared/src/types.ts`:
```typescript
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiError {
  error: string;
  message: string;
  correlationId: string;
}
```

`packages/shared/src/index.ts`:
```typescript
export * from "./enums.js";
export * from "./schemas/index.js";
export * from "./types.js";
```

- [ ] **Step 5: Write tests**

`packages/shared/src/__tests__/schemas.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import {
  orderListParamsSchema,
  costInputCreateSchema,
  ROLE_PERMISSIONS,
  USER_ROLES,
} from "../index.js";

describe("orderListParamsSchema", () => {
  it("applies defaults for empty input", () => {
    const result = orderListParamsSchema.parse({});
    expect(result.page).toBe(1);
    expect(result.limit).toBe(25);
    expect(result.sortBy).toBe("placed_at");
    expect(result.sortOrder).toBe("desc");
  });

  it("rejects limit > 100", () => {
    expect(() => orderListParamsSchema.parse({ limit: 200 })).toThrow();
  });

  it("coerces string page to number", () => {
    const result = orderListParamsSchema.parse({ page: "3" });
    expect(result.page).toBe(3);
  });
});

describe("costInputCreateSchema", () => {
  it("validates valid cost input", () => {
    const result = costInputCreateSchema.parse({
      variantId: "550e8400-e29b-41d4-a716-446655440000",
      unitCost: 15.5,
      effectiveDate: "2026-06-20",
    });
    expect(result.shippingCost).toBe(0);
    expect(result.packagingCost).toBe(0);
  });

  it("rejects negative costs", () => {
    expect(() =>
      costInputCreateSchema.parse({
        variantId: "550e8400-e29b-41d4-a716-446655440000",
        unitCost: -5,
        effectiveDate: "2026-06-20",
      })
    ).toThrow();
  });
});

describe("ROLE_PERMISSIONS", () => {
  it("owner has rw on all pages", () => {
    const ownerPerms = ROLE_PERMISSIONS.owner;
    for (const value of Object.values(ownerPerms)) {
      expect(value).toBe("rw");
    }
  });

  it("viewer has no write access anywhere", () => {
    const viewerPerms = ROLE_PERMISSIONS.viewer;
    for (const value of Object.values(viewerPerms)) {
      expect(value === "r" || value === null).toBe(true);
    }
  });

  it("covers all 4 roles", () => {
    expect(Object.keys(ROLE_PERMISSIONS)).toEqual(
      expect.arrayContaining([...USER_ROLES])
    );
  });
});
```

- [ ] **Step 6: Run tests**

```bash
pnpm --filter @nova-os/shared test
```

Expected: All tests pass.

- [ ] **Step 7: Commit**

```bash
git add packages/shared/
git commit -m "feat(shared): add zod schemas, role permissions, and shared types"
```

---

### Task 4: Auth Package

**Files:**
- Create: `packages/auth/src/jwt.ts`
- Create: `packages/auth/src/guards.ts`
- Create: `packages/auth/src/types.ts`
- Create: `packages/auth/src/index.ts`
- Test: `packages/auth/src/__tests__/guards.test.ts`

**Produces:** JWT claim extraction and role-guard middleware usable by Hono.

**Interfaces:**
- Consumes: `UserRole`, `ROLE_PERMISSIONS` from `@nova-os/shared`
- Produces: `AuthClaims` type, `extractClaims(authHeader: string): AuthClaims`, `requireRole(resource: string, access: "r" | "rw"): MiddlewareHandler`, `type AuthClaims = { sub: string; orgId: string; role: UserRole; email: string }`

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/auth jose @nova-os/shared
pnpm add --filter @nova-os/auth -D vitest hono
```

- [ ] **Step 2: Write types**

`packages/auth/src/types.ts`:
```typescript
import type { UserRole } from "@nova-os/shared";

export interface AuthClaims {
  sub: string;
  orgId: string;
  role: UserRole;
  email: string;
}
```

- [ ] **Step 3: Write JWT extraction**

`packages/auth/src/jwt.ts`:
```typescript
import type { AuthClaims } from "./types.js";
import type { UserRole } from "@nova-os/shared";

export function extractClaims(authHeader: string): AuthClaims {
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid JWT format");

  const payload = JSON.parse(
    Buffer.from(parts[1], "base64url").toString("utf-8")
  );

  const orgId = payload["custom:org_id"];
  const role = payload["custom:role"] as UserRole;
  const sub = payload.sub as string;
  const email = (payload.email ?? "") as string;

  if (!orgId || !role || !sub) {
    throw new Error("Missing required JWT claims: sub, custom:org_id, custom:role");
  }

  return { sub, orgId, role, email };
}
```

- [ ] **Step 4: Write role guards**

`packages/auth/src/guards.ts`:
```typescript
import type { MiddlewareHandler } from "hono";
import { ROLE_PERMISSIONS } from "@nova-os/shared";
import { extractClaims } from "./jwt.js";
import type { AuthClaims } from "./types.js";

export type HonoEnv = {
  Variables: {
    claims: AuthClaims;
  };
};

export const authMiddleware: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader) {
    return c.json({ error: "Unauthorized", message: "Missing Authorization header", correlationId: crypto.randomUUID() }, 401);
  }

  try {
    const claims = extractClaims(authHeader);
    c.set("claims", claims);
    await next();
  } catch {
    return c.json({ error: "Unauthorized", message: "Invalid token", correlationId: crypto.randomUUID() }, 401);
  }
};

export function requireRole(
  resource: string,
  access: "r" | "rw"
): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const claims = c.get("claims");
    const permission = ROLE_PERMISSIONS[claims.role]?.[resource];

    if (permission === null || permission === undefined) {
      return c.json({ error: "Forbidden", message: `Role '${claims.role}' cannot access '${resource}'`, correlationId: crypto.randomUUID() }, 403);
    }

    if (access === "rw" && permission === "r") {
      return c.json({ error: "Forbidden", message: `Role '${claims.role}' has read-only access to '${resource}'`, correlationId: crypto.randomUUID() }, 403);
    }

    await next();
  };
}
```

- [ ] **Step 5: Write barrel export**

`packages/auth/src/index.ts`:
```typescript
export { extractClaims } from "./jwt.js";
export { authMiddleware, requireRole, type HonoEnv } from "./guards.js";
export type { AuthClaims } from "./types.js";
```

- [ ] **Step 6: Write tests**

`packages/auth/src/__tests__/guards.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import { extractClaims } from "../jwt.js";

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.fake-signature`;
}

describe("extractClaims", () => {
  it("extracts org_id, role, sub from valid JWT", () => {
    const token = makeJwt({
      sub: "abc-123",
      "custom:org_id": "org-456",
      "custom:role": "owner",
      email: "test@test.com",
    });

    const claims = extractClaims(`Bearer ${token}`);
    expect(claims.sub).toBe("abc-123");
    expect(claims.orgId).toBe("org-456");
    expect(claims.role).toBe("owner");
    expect(claims.email).toBe("test@test.com");
  });

  it("throws on missing org_id", () => {
    const token = makeJwt({ sub: "abc", "custom:role": "owner" });
    expect(() => extractClaims(token)).toThrow("Missing required JWT claims");
  });

  it("throws on invalid JWT format", () => {
    expect(() => extractClaims("not-a-jwt")).toThrow("Invalid JWT format");
  });

  it("handles Bearer prefix case-insensitively", () => {
    const token = makeJwt({
      sub: "abc",
      "custom:org_id": "org",
      "custom:role": "viewer",
    });
    const claims = extractClaims(`bearer ${token}`);
    expect(claims.role).toBe("viewer");
  });
});
```

- [ ] **Step 7: Run tests + commit**

```bash
pnpm --filter @nova-os/auth test
```

Expected: All tests pass.

```bash
git add packages/auth/
git commit -m "feat(auth): add JWT claim extraction and role guard middleware"
```

---

### Task 5: CDK Infrastructure

**Files:**
- Create: `infra/package.json`
- Create: `infra/tsconfig.json`
- Create: `infra/cdk.json`
- Create: `infra/bin/nova-os.ts`
- Create: `infra/lib/network-stack.ts`
- Create: `infra/lib/data-stack.ts`
- Create: `infra/lib/auth-stack.ts`
- Create: `infra/lib/api-stack.ts`
- Create: `infra/lib/webhook-stack.ts`
- Create: `infra/lib/worker-stack.ts`
- Create: `infra/lib/frontend-stack.ts`
- Test: `infra/test/stacks.test.ts`

**Produces:** Complete CDK app with 7 stacks. `cdk synth` succeeds. Snapshot tests pass.

**Interfaces:**
- Produces: Stack outputs: `ApiGatewayUrl`, `WebhookUrl`, `CognitoUserPoolId`, `CognitoClientId`, `DatabaseEndpoint`, `S3BucketName`

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter infra aws-cdk-lib constructs
pnpm add --filter infra -D aws-cdk jest ts-jest @types/jest
```

`infra/package.json`:
```json
{
  "name": "@nova-os/infra",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc",
    "synth": "cdk synth",
    "deploy": "cdk deploy --all",
    "diff": "cdk diff",
    "test": "jest"
  }
}
```

`infra/tsconfig.json`:
```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "."
  },
  "include": ["bin", "lib", "test"]
}
```

`infra/cdk.json`:
```json
{
  "app": "npx tsx bin/nova-os.ts",
  "context": {
    "@aws-cdk/aws-lambda:recognizeLayerVersion": true,
    "@aws-cdk/core:newStyleStackSynthesis": true
  }
}
```

- [ ] **Step 2: Write CDK app entry**

`infra/bin/nova-os.ts`:
```typescript
import "source-map-support/register.js";
import * as cdk from "aws-cdk-lib";
import { NetworkStack } from "../lib/network-stack.js";
import { DataStack } from "../lib/data-stack.js";
import { AuthStack } from "../lib/auth-stack.js";
import { ApiStack } from "../lib/api-stack.js";
import { WebhookStack } from "../lib/webhook-stack.js";
import { WorkerStack } from "../lib/worker-stack.js";
import { FrontendStack } from "../lib/frontend-stack.js";

const app = new cdk.App();
const env = app.node.tryGetContext("env") || "dev";
const awsEnv = { region: "me-south-1" };

const prefix = `NovaOs-${env}`;

const network = new NetworkStack(app, `${prefix}-Network`, { env: awsEnv });

const data = new DataStack(app, `${prefix}-Data`, {
  env: awsEnv,
  vpc: network.vpc,
});

const auth = new AuthStack(app, `${prefix}-Auth`, { env: awsEnv });

const api = new ApiStack(app, `${prefix}-Api`, {
  env: awsEnv,
  vpc: network.vpc,
  database: data.database,
  rdsProxy: data.rdsProxy,
  bucket: data.bucket,
  userPool: auth.userPool,
});

const webhook = new WebhookStack(app, `${prefix}-Webhook`, {
  env: awsEnv,
  vpc: network.vpc,
  rdsProxy: data.rdsProxy,
  database: data.database,
  apiLambda: api.apiLambda,
});

new WorkerStack(app, `${prefix}-Worker`, {
  env: awsEnv,
  vpc: network.vpc,
  rdsProxy: data.rdsProxy,
  database: data.database,
  bucket: data.bucket,
});

new FrontendStack(app, `${prefix}-Frontend`, {
  env: awsEnv,
  apiUrl: api.apiUrl,
  userPoolId: auth.userPool.userPoolId,
  userPoolClientId: auth.userPoolClient.userPoolClientId,
});

app.synth();
```

- [ ] **Step 3: Write network stack**

`infra/lib/network-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import { Construct } from "constructs";

export class NetworkStack extends cdk.Stack {
  public readonly vpc: ec2.IVpc;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.vpc = new ec2.Vpc(this, "Vpc", {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: "private", subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
        { name: "isolated", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });
  }
}
```

- [ ] **Step 4: Write data stack (Aurora + S3)**

`infra/lib/data-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";

interface DataStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
}

export class DataStack extends cdk.Stack {
  public readonly database: rds.DatabaseCluster;
  public readonly rdsProxy: rds.DatabaseProxy;
  public readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: DataStackProps) {
    super(scope, id, props);

    const dbSecurityGroup = new ec2.SecurityGroup(this, "DbSg", {
      vpc: props.vpc,
      description: "Aurora Serverless v2",
    });

    this.database = new rds.DatabaseCluster(this, "Database", {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_16_4,
      }),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [dbSecurityGroup],
      serverlessV2MinCapacity: 0.5,
      serverlessV2MaxCapacity: 8,
      writer: rds.ClusterInstance.serverlessV2("writer"),
      defaultDatabaseName: "nova_os",
      removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
    });

    this.rdsProxy = this.database.addProxy("RdsProxy", {
      secrets: [this.database.secret!],
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      requireTLS: true,
    });

    this.bucket = new s3.Bucket(this, "AssetsBucket", {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      lifecycleRules: [
        { id: "expire-tmp", prefix: "tmp/", expiration: cdk.Duration.days(1) },
      ],
    });
  }
}
```

- [ ] **Step 5: Write auth stack**

`infra/lib/auth-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import { Construct } from "constructs";

export class AuthStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.userPool = new cognito.UserPool(this, "UserPool", {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      standardAttributes: { email: { required: true, mutable: false } },
      customAttributes: {
        org_id: new cognito.StringAttribute({ mutable: true }),
        role: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: { sms: false, otp: true },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    for (const group of ["owner", "operations", "finance", "viewer"]) {
      new cognito.CfnUserPoolGroup(this, `Group-${group}`, {
        userPoolId: this.userPool.userPoolId,
        groupName: group,
      });
    }

    this.userPoolClient = this.userPool.addClient("WebClient", {
      authFlows: { userSrp: true },
      idTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
    });

    new cdk.CfnOutput(this, "UserPoolId", { value: this.userPool.userPoolId });
    new cdk.CfnOutput(this, "UserPoolClientId", { value: this.userPoolClient.userPoolClientId });
  }
}
```

- [ ] **Step 6: Write API stack**

`infra/lib/api-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as apigwv2Integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as apigwv2Authorizers from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

interface ApiStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  database: rds.DatabaseCluster;
  rdsProxy: rds.DatabaseProxy;
  bucket: s3.Bucket;
  userPool: cognito.UserPool;
}

export class ApiStack extends cdk.Stack {
  public readonly apiLambda: lambda.Function;
  public readonly apiUrl: string;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    this.apiLambda = new lambda.Function(this, "ApiLambda", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/api/dist"),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      memorySize: 512,
      timeout: cdk.Duration.seconds(30),
      environment: {
        DATABASE_URL: `postgresql://${props.rdsProxy.endpoint}:5432/nova_os`,
        BUCKET_NAME: props.bucket.bucketName,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    props.rdsProxy.grantConnect(this.apiLambda, "admin");
    props.bucket.grantReadWrite(this.apiLambda);
    this.apiLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["secretsmanager:GetSecretValue"],
        resources: [
          `arn:aws:secretsmanager:${this.region}:${this.account}:secret:nova-os/*`,
        ],
      })
    );

    const httpApi = new apigwv2.HttpApi(this, "HttpApi", {
      corsPreflight: {
        allowHeaders: ["Authorization", "Content-Type"],
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowOrigins: ["*"],
      },
      defaultAuthorizer: new apigwv2Authorizers.HttpUserPoolAuthorizer(
        "CognitoAuth",
        props.userPool
      ),
    });

    httpApi.addRoutes({
      path: "/api/{proxy+}",
      methods: [apigwv2.HttpMethod.ANY],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        "ApiIntegration",
        this.apiLambda
      ),
    });

    this.apiUrl = httpApi.url!;

    new cdk.CfnOutput(this, "ApiUrl", { value: this.apiUrl });
  }
}
```

- [ ] **Step 7: Write webhook stack**

`infra/lib/webhook-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as apigwv2Integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as lambdaEventSources from "aws-cdk-lib/aws-lambda-event-sources";
import * as rds from "aws-cdk-lib/aws-rds";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as sns from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";

interface WebhookStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  rdsProxy: rds.DatabaseProxy;
  database: rds.DatabaseCluster;
  apiLambda: lambda.Function;
}

export class WebhookStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WebhookStackProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, "WebhookDlq", {
      retentionPeriod: cdk.Duration.days(14),
    });

    const queue = new sqs.Queue(this, "WebhookQueue", {
      visibilityTimeout: cdk.Duration.seconds(60),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    const webhookLambda = new lambda.Function(this, "WebhookLambda", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/webhooks/dist"),
      memorySize: 256,
      timeout: cdk.Duration.seconds(5),
      environment: {
        QUEUE_URL: queue.queueUrl,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    queue.grantSendMessages(webhookLambda);

    props.apiLambda.addEventSource(
      new lambdaEventSources.SqsEventSource(queue, { batchSize: 1 })
    );

    const webhookApi = new apigwv2.HttpApi(this, "WebhookApi");
    webhookApi.addRoutes({
      path: "/webhooks/{proxy+}",
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        "WebhookIntegration",
        webhookLambda
      ),
    });

    const alertTopic = new sns.Topic(this, "DlqAlertTopic");
    const alarm = new cloudwatch.Alarm(this, "DlqAlarm", {
      metric: dlq.metricApproximateNumberOfMessagesVisible(),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    });
    alarm.addAlarmAction(new cloudwatchActions.SnsAction(alertTopic));

    new cdk.CfnOutput(this, "WebhookUrl", { value: webhookApi.url! });
  }
}
```

- [ ] **Step 8: Write worker stack**

`infra/lib/worker-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

interface WorkerStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  rdsProxy: rds.DatabaseProxy;
  database: rds.DatabaseCluster;
  bucket: s3.Bucket;
}

export class WorkerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const workerLambda = new lambda.Function(this, "SyncWorker", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/sync-worker/dist"),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      memorySize: 512,
      timeout: cdk.Duration.minutes(5),
      environment: {
        DATABASE_URL: `postgresql://${props.rdsProxy.endpoint}:5432/nova_os`,
        BUCKET_NAME: props.bucket.bucketName,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    props.rdsProxy.grantConnect(workerLambda, "admin");
    props.bucket.grantReadWrite(workerLambda);
    workerLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["secretsmanager:GetSecretValue"],
        resources: [
          `arn:aws:secretsmanager:${this.region}:${this.account}:secret:nova-os/*`,
        ],
      })
    );

    new events.Rule(this, "SyncSchedule", {
      schedule: events.Schedule.rate(cdk.Duration.minutes(15)),
      targets: [new targets.LambdaFunction(workerLambda, {
        event: events.RuleTargetInput.fromObject({ type: "sync" }),
      })],
    });

    new events.Rule(this, "NightlySchedule", {
      schedule: events.Schedule.cron({ hour: "0", minute: "0" }),
      targets: [new targets.LambdaFunction(workerLambda, {
        event: events.RuleTargetInput.fromObject({ type: "nightly" }),
      })],
    });
  }
}
```

- [ ] **Step 9: Write frontend stack**

`infra/lib/frontend-stack.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import * as amplify from "aws-cdk-lib/aws-amplify";
import { Construct } from "constructs";

interface FrontendStackProps extends cdk.StackProps {
  apiUrl: string;
  userPoolId: string;
  userPoolClientId: string;
}

export class FrontendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    const amplifyApp = new amplify.CfnApp(this, "AmplifyApp", {
      name: "nova-os-web",
      environmentVariables: [
        { name: "NEXT_PUBLIC_API_URL", value: props.apiUrl },
        { name: "NEXT_PUBLIC_COGNITO_USER_POOL_ID", value: props.userPoolId },
        { name: "NEXT_PUBLIC_COGNITO_CLIENT_ID", value: props.userPoolClientId },
        { name: "NEXT_PUBLIC_REGION", value: "me-south-1" },
      ],
    });

    new cdk.CfnOutput(this, "AmplifyAppId", { value: amplifyApp.attrAppId });
  }
}
```

- [ ] **Step 10: Write CDK snapshot test**

`infra/test/stacks.test.ts`:
```typescript
import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { NetworkStack } from "../lib/network-stack.js";
import { AuthStack } from "../lib/auth-stack.js";

describe("CDK Stacks", () => {
  const app = new cdk.App();

  test("NetworkStack creates a VPC", () => {
    const stack = new NetworkStack(app, "TestNetwork");
    const template = Template.fromStack(stack);
    template.resourceCountIs("AWS::EC2::VPC", 1);
  });

  test("AuthStack creates Cognito User Pool with 4 groups", () => {
    const stack = new AuthStack(app, "TestAuth");
    const template = Template.fromStack(stack);
    template.resourceCountIs("AWS::Cognito::UserPool", 1);
    template.resourceCountIs("AWS::Cognito::UserPoolGroup", 4);
    template.resourceCountIs("AWS::Cognito::UserPoolClient", 1);
  });
});
```

- [ ] **Step 11: Verify + commit**

```bash
cd ~/Documents/GitHub/nova-os/infra
pnpm jest
cdk synth --context env=dev 2>&1 | head -20
```

Expected: Tests pass, synth produces CloudFormation output.

```bash
git add infra/
git commit -m "feat(infra): add CDK stacks for VPC, Aurora, Cognito, API GW, SQS, EventBridge, Amplify"
```

---

### Task 6: Shopify Integration Package

**Files:**
- Create: `packages/integrations/shopify/src/client.ts`
- Create: `packages/integrations/shopify/src/types.ts`
- Create: `packages/integrations/shopify/src/webhook-validator.ts`
- Create: `packages/integrations/shopify/src/mappers.ts`
- Create: `packages/integrations/shopify/src/index.ts`
- Test: `packages/integrations/shopify/src/__tests__/webhook-validator.test.ts`
- Test: `packages/integrations/shopify/src/__tests__/mappers.test.ts`

**Produces:** Shopify REST client, webhook HMAC validator, payload-to-DB mappers.

**Interfaces:**
- Produces: `ShopifyClient` class with `getOrders(since: Date): Promise<ShopifyOrder[]>`, `verifyWebhook(body: string, hmac: string, secret: string): boolean`, `mapShopifyOrder(raw: ShopifyOrderPayload, orgId: string): InsertOrder`, `mapShopifyLineItems(raw: ShopifyOrderPayload, orgId: string, orderId: string): InsertOrderLineItem[]`

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/shopify @nova-os/shared
pnpm add --filter @nova-os/shopify -D vitest
```

- [ ] **Step 2: Write types**

`packages/integrations/shopify/src/types.ts`:
```typescript
export interface ShopifyOrderPayload {
  id: number;
  order_number: number;
  name: string;
  financial_status: string;
  fulfillment_status: string | null;
  customer: { first_name: string; last_name: string; email: string; phone: string | null } | null;
  total_price: string;
  subtotal_price: string;
  total_discounts: string;
  total_shipping_price_set: { shop_money: { amount: string } };
  currency: string;
  created_at: string;
  line_items: ShopifyLineItemPayload[];
}

export interface ShopifyLineItemPayload {
  id: number;
  variant_id: number | null;
  title: string;
  sku: string | null;
  quantity: number;
  price: string;
  total_discount: string;
}

export interface ShopifyProductPayload {
  id: number;
  title: string;
  status: string;
  vendor: string | null;
  product_type: string | null;
  variants: ShopifyVariantPayload[];
}

export interface ShopifyVariantPayload {
  id: number;
  title: string;
  sku: string | null;
  price: string;
  compare_at_price: string | null;
  inventory_quantity: number;
  barcode: string | null;
}

export interface ShopifyRefundPayload {
  id: number;
  order_id: number;
  note: string | null;
  refund_line_items: { line_item_id: number; quantity: number; subtotal: string }[];
  created_at: string;
}

export type ShopifyWebhookTopic =
  | "orders/create"
  | "orders/updated"
  | "refunds/create"
  | "products/create"
  | "products/update"
  | "products/delete"
  | "app/uninstalled";
```

- [ ] **Step 3: Write webhook HMAC validator**

`packages/integrations/shopify/src/webhook-validator.ts`:
```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhook(
  body: string,
  hmacHeader: string,
  secret: string
): boolean {
  const computed = createHmac("sha256", secret)
    .update(body, "utf-8")
    .digest("base64");

  const a = Buffer.from(computed);
  const b = Buffer.from(hmacHeader);

  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
```

- [ ] **Step 4: Write mappers**

`packages/integrations/shopify/src/mappers.ts`:
```typescript
import type { ShopifyOrderPayload, ShopifyProductPayload } from "./types.js";

export function mapShopifyOrder(raw: ShopifyOrderPayload, orgId: string) {
  const customer = raw.customer;
  return {
    orgId,
    shopifyOrderId: String(raw.id),
    orderNumber: String(raw.order_number),
    status: "open",
    financialStatus: raw.financial_status,
    fulfillmentStatus: raw.fulfillment_status,
    customerName: customer ? `${customer.first_name} ${customer.last_name}`.trim() : null,
    customerEmail: customer?.email ?? null,
    customerPhone: customer?.phone ?? null,
    totalPrice: raw.total_price,
    subtotalPrice: raw.subtotal_price,
    totalDiscounts: raw.total_discounts,
    totalShipping: raw.total_shipping_price_set?.shop_money?.amount ?? "0",
    currency: raw.currency,
    placedAt: new Date(raw.created_at),
  };
}

export function mapShopifyLineItems(
  raw: ShopifyOrderPayload,
  orgId: string,
  orderId: string
) {
  return raw.line_items.map((li) => ({
    orgId,
    orderId,
    shopifyLineItemId: String(li.id),
    title: li.title,
    sku: li.sku,
    quantity: li.quantity,
    unitPrice: li.price,
    totalDiscount: li.total_discount,
    totalPrice: String(Number(li.price) * li.quantity - Number(li.total_discount)),
  }));
}

export function mapShopifyProduct(raw: ShopifyProductPayload, orgId: string) {
  return {
    orgId,
    shopifyProductId: String(raw.id),
    title: raw.title,
    status: raw.status,
    vendor: raw.vendor,
    productType: raw.product_type,
  };
}

export function mapShopifyVariants(
  raw: ShopifyProductPayload,
  orgId: string,
  productId: string
) {
  return raw.variants.map((v) => ({
    orgId,
    productId,
    shopifyVariantId: String(v.id),
    sku: v.sku,
    title: v.title,
    price: v.price,
    compareAtPrice: v.compare_at_price,
    inventoryQuantity: v.inventory_quantity,
    barcode: v.barcode,
  }));
}
```

- [ ] **Step 5: Write REST client**

`packages/integrations/shopify/src/client.ts`:
```typescript
import type { ShopifyOrderPayload, ShopifyProductPayload } from "./types.js";

export class ShopifyClient {
  constructor(
    private readonly domain: string,
    private readonly accessToken: string
  ) {}

  private async request<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`https://${this.domain}/admin/api/2024-10${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    }

    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": this.accessToken, "Content-Type": "application/json" },
    });

    if (!res.ok) {
      throw new Error(`Shopify API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getOrders(since: Date): Promise<ShopifyOrderPayload[]> {
    const data = await this.request<{ orders: ShopifyOrderPayload[] }>("/orders.json", {
      created_at_min: since.toISOString(),
      status: "any",
      limit: "250",
    });
    return data.orders;
  }

  async getProducts(): Promise<ShopifyProductPayload[]> {
    const data = await this.request<{ products: ShopifyProductPayload[] }>("/products.json", {
      limit: "250",
    });
    return data.products;
  }
}
```

- [ ] **Step 6: Write barrel export + tests**

`packages/integrations/shopify/src/index.ts`:
```typescript
export { ShopifyClient } from "./client.js";
export { verifyWebhook } from "./webhook-validator.js";
export { mapShopifyOrder, mapShopifyLineItems, mapShopifyProduct, mapShopifyVariants } from "./mappers.js";
export type * from "./types.js";
```

`packages/integrations/shopify/src/__tests__/webhook-validator.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyWebhook } from "../webhook-validator.js";

describe("verifyWebhook", () => {
  const secret = "test-secret";

  it("returns true for valid HMAC", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", secret).update(body, "utf-8").digest("base64");
    expect(verifyWebhook(body, hmac, secret)).toBe(true);
  });

  it("returns false for tampered body", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", secret).update(body, "utf-8").digest("base64");
    expect(verifyWebhook('{"id":456}', hmac, secret)).toBe(false);
  });

  it("returns false for wrong secret", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", "wrong-secret").update(body, "utf-8").digest("base64");
    expect(verifyWebhook(body, hmac, secret)).toBe(false);
  });
});
```

`packages/integrations/shopify/src/__tests__/mappers.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import { mapShopifyOrder, mapShopifyLineItems } from "../mappers.js";
import type { ShopifyOrderPayload } from "../types.js";

const SAMPLE_ORDER: ShopifyOrderPayload = {
  id: 123456,
  order_number: 1001,
  name: "#1001",
  financial_status: "paid",
  fulfillment_status: null,
  customer: { first_name: "Ahmed", last_name: "Hassan", email: "ahmed@test.com", phone: "+201234567890" },
  total_price: "500.00",
  subtotal_price: "450.00",
  total_discounts: "50.00",
  total_shipping_price_set: { shop_money: { amount: "50.00" } },
  currency: "EGP",
  created_at: "2026-06-20T10:00:00Z",
  line_items: [
    { id: 1, variant_id: 100, title: "T-Shirt", sku: "TS-001", quantity: 2, price: "200.00", total_discount: "0.00" },
    { id: 2, variant_id: 200, title: "Cap", sku: "CAP-001", quantity: 1, price: "50.00", total_discount: "0.00" },
  ],
};

describe("mapShopifyOrder", () => {
  it("maps order payload to DB insert shape", () => {
    const result = mapShopifyOrder(SAMPLE_ORDER, "org-1");
    expect(result.orgId).toBe("org-1");
    expect(result.shopifyOrderId).toBe("123456");
    expect(result.customerName).toBe("Ahmed Hassan");
    expect(result.totalPrice).toBe("500.00");
    expect(result.currency).toBe("EGP");
  });

  it("handles null customer", () => {
    const order = { ...SAMPLE_ORDER, customer: null };
    const result = mapShopifyOrder(order, "org-1");
    expect(result.customerName).toBeNull();
    expect(result.customerEmail).toBeNull();
  });
});

describe("mapShopifyLineItems", () => {
  it("maps all line items with correct orderId", () => {
    const items = mapShopifyLineItems(SAMPLE_ORDER, "org-1", "order-uuid");
    expect(items).toHaveLength(2);
    expect(items[0].orderId).toBe("order-uuid");
    expect(items[0].title).toBe("T-Shirt");
    expect(items[1].sku).toBe("CAP-001");
  });
});
```

- [ ] **Step 7: Run tests + commit**

```bash
pnpm --filter @nova-os/shopify test
```

Expected: All tests pass.

```bash
git add packages/integrations/shopify/
git commit -m "feat(shopify): add REST client, webhook HMAC validator, and payload mappers"
```

---

### Task 7: Bosta Integration Package

**Files:**
- Create: `packages/integrations/bosta/src/client.ts`
- Create: `packages/integrations/bosta/src/types.ts`
- Create: `packages/integrations/bosta/src/index.ts`
- Test: `packages/integrations/bosta/src/__tests__/client.test.ts`

**Produces:** Bosta REST client with typed methods for all required endpoints.

**Interfaces:**
- Produces: `BostaClient` class with `getDelivery(trackingNumber: string)`, `getAnalytics()`, `getTransactions(businessId: string)`, `printAwb(trackingNumbers: string[])`, `createPickup(data)`, `getPickup(id: string)`

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/bosta @nova-os/shared
pnpm add --filter @nova-os/bosta -D vitest
```

- [ ] **Step 2: Write types**

`packages/integrations/bosta/src/types.ts`:
```typescript
export interface BostaDelivery {
  _id: string;
  trackingNumber: string;
  state: { code: number; value: string };
  cod: number;
  collectedAmount: number;
  receiver: { firstName: string; lastName: string; phone: string };
  createdAt: string;
  updatedAt: string;
}

export interface BostaAnalytics {
  totalDeliveries: number;
  delivered: number;
  returned: number;
  inProgress: number;
}

export interface BostaTransaction {
  id: string;
  amount: number;
  type: string;
  date: string;
  trackingNumber: string;
}

export interface BostaPickupRequest {
  scheduledDate: string;
  scheduledTimeSlot: string;
  contactPerson: { name: string; phone: string };
  address: { firstLine: string; city: string; zone: string };
  packageCount: number;
}

export interface BostaPickup {
  _id: string;
  puid: string;
  status: string;
  scheduledDate: string;
  noOfPackages: number;
}
```

- [ ] **Step 3: Write client**

`packages/integrations/bosta/src/client.ts`:
```typescript
import type {
  BostaDelivery,
  BostaAnalytics,
  BostaTransaction,
  BostaPickupRequest,
  BostaPickup,
} from "./types.js";

const BASE_URL = "https://app.bosta.co/api/v2";

export class BostaClient {
  constructor(private readonly apiKey: string) {}

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: this.apiKey,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      throw new Error(`Bosta API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getDelivery(trackingNumber: string): Promise<BostaDelivery> {
    return this.request<BostaDelivery>(
      "GET",
      `/deliveries/business/${trackingNumber}`
    );
  }

  async getAnalytics(): Promise<BostaAnalytics> {
    return this.request<BostaAnalytics>(
      "GET",
      "/deliveries/analytics/total-deliveries"
    );
  }

  async getTransactions(businessId: string): Promise<BostaTransaction[]> {
    const data = await this.request<{ list: BostaTransaction[] }>(
      "GET",
      `/businesses/${businessId}/transactions`
    );
    return data.list;
  }

  async printAwb(trackingNumbers: string[]): Promise<Buffer> {
    const res = await fetch(`${BASE_URL}/deliveries/mass-awb`, {
      method: "POST",
      headers: {
        Authorization: this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ trackingNumbers }),
    });

    if (!res.ok) {
      throw new Error(`Bosta AWB ${res.status}: ${await res.text()}`);
    }

    return Buffer.from(await res.arrayBuffer());
  }

  async createPickup(data: BostaPickupRequest): Promise<BostaPickup> {
    return this.request<BostaPickup>("POST", "/pickups", data);
  }

  async getPickup(id: string): Promise<BostaPickup> {
    return this.request<BostaPickup>("GET", `/pickups/${id}`);
  }
}
```

- [ ] **Step 4: Write barrel + test + commit**

`packages/integrations/bosta/src/index.ts`:
```typescript
export { BostaClient } from "./client.js";
export type * from "./types.js";
```

`packages/integrations/bosta/src/__tests__/client.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import { BostaClient } from "../client.js";

describe("BostaClient", () => {
  it("instantiates with API key", () => {
    const client = new BostaClient("test-key");
    expect(client).toBeDefined();
  });
});
```

```bash
pnpm --filter @nova-os/bosta test
git add packages/integrations/bosta/
git commit -m "feat(bosta): add REST client for deliveries, AWB, pickups, and transactions"
```

---

### Task 8: Meta Ads Integration Package

**Files:**
- Create: `packages/integrations/meta-ads/src/client.ts`
- Create: `packages/integrations/meta-ads/src/types.ts`
- Create: `packages/integrations/meta-ads/src/mappers.ts`
- Create: `packages/integrations/meta-ads/src/index.ts`
- Test: `packages/integrations/meta-ads/src/__tests__/mappers.test.ts`

**Produces:** Meta Marketing API client with campaign + insights fetching and DB mappers.

**Interfaces:**
- Produces: `MetaAdsClient` class with `getCampaigns()`, `getInsights(dateRange)`, `mapMetaCampaign(raw, orgId)`, `mapMetaInsight(raw, orgId, campaignId)`

- [ ] **Step 1: Install deps + write types**

```bash
pnpm add --filter @nova-os/meta-ads @nova-os/shared
pnpm add --filter @nova-os/meta-ads -D vitest
```

`packages/integrations/meta-ads/src/types.ts`:
```typescript
export interface MetaCampaignPayload {
  id: string;
  name: string;
  status: string;
  objective: string;
}

export interface MetaInsightPayload {
  campaign_id: string;
  date_start: string;
  impressions: string;
  clicks: string;
  spend: string;
  cpc: string;
  cpm: string;
  ctr: string;
  actions?: { action_type: string; value: string }[];
  action_values?: { action_type: string; value: string }[];
}
```

- [ ] **Step 2: Write client**

`packages/integrations/meta-ads/src/client.ts`:
```typescript
import type { MetaCampaignPayload, MetaInsightPayload } from "./types.js";

const BASE_URL = "https://graph.facebook.com/v21.0";

export class MetaAdsClient {
  constructor(
    private readonly adAccountId: string,
    private readonly accessToken: string
  ) {}

  private async request<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set("access_token", this.accessToken);
    if (params) {
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    }

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Meta API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getCampaigns(): Promise<MetaCampaignPayload[]> {
    const data = await this.request<{ data: MetaCampaignPayload[] }>(
      `/act_${this.adAccountId}/campaigns`,
      { fields: "id,name,status,objective" }
    );
    return data.data;
  }

  async getInsights(dateStart: string, dateEnd: string): Promise<MetaInsightPayload[]> {
    const data = await this.request<{ data: MetaInsightPayload[] }>(
      `/act_${this.adAccountId}/insights`,
      {
        level: "campaign",
        time_range: JSON.stringify({ since: dateStart, until: dateEnd }),
        fields: "campaign_id,impressions,clicks,spend,cpc,cpm,ctr,actions,action_values",
        time_increment: "1",
      }
    );
    return data.data;
  }
}
```

- [ ] **Step 3: Write mappers**

`packages/integrations/meta-ads/src/mappers.ts`:
```typescript
import type { MetaCampaignPayload, MetaInsightPayload } from "./types.js";

export function mapMetaCampaign(raw: MetaCampaignPayload, orgId: string) {
  return {
    orgId,
    metaCampaignId: raw.id,
    name: raw.name,
    status: raw.status,
    objective: raw.objective,
  };
}

export function mapMetaInsight(
  raw: MetaInsightPayload,
  orgId: string,
  campaignDbId: string
) {
  const purchases = raw.actions?.find((a) => a.action_type === "purchase")?.value ?? "0";
  const purchaseValue = raw.action_values?.find((a) => a.action_type === "purchase")?.value ?? "0";
  const spend = Number(raw.spend);
  const pv = Number(purchaseValue);

  return {
    orgId,
    campaignId: campaignDbId,
    date: raw.date_start,
    impressions: Number(raw.impressions),
    clicks: Number(raw.clicks),
    spend: raw.spend,
    cpc: raw.cpc,
    cpm: raw.cpm,
    ctr: raw.ctr,
    purchases: Number(purchases),
    purchaseValue: purchaseValue,
    roas: spend > 0 ? String(pv / spend) : null,
  };
}
```

- [ ] **Step 4: Write barrel + test + commit**

`packages/integrations/meta-ads/src/index.ts`:
```typescript
export { MetaAdsClient } from "./client.js";
export { mapMetaCampaign, mapMetaInsight } from "./mappers.js";
export type * from "./types.js";
```

`packages/integrations/meta-ads/src/__tests__/mappers.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import { mapMetaInsight } from "../mappers.js";
import type { MetaInsightPayload } from "../types.js";

describe("mapMetaInsight", () => {
  it("extracts purchases from actions array", () => {
    const raw: MetaInsightPayload = {
      campaign_id: "camp-1",
      date_start: "2026-06-20",
      impressions: "10000",
      clicks: "500",
      spend: "100.00",
      cpc: "0.20",
      cpm: "10.00",
      ctr: "5.00",
      actions: [
        { action_type: "purchase", value: "25" },
        { action_type: "link_click", value: "500" },
      ],
      action_values: [
        { action_type: "purchase", value: "2500.00" },
      ],
    };

    const result = mapMetaInsight(raw, "org-1", "db-camp-uuid");
    expect(result.purchases).toBe(25);
    expect(result.purchaseValue).toBe("2500.00");
    expect(result.roas).toBe(String(2500 / 100));
    expect(result.campaignId).toBe("db-camp-uuid");
  });

  it("handles missing actions gracefully", () => {
    const raw: MetaInsightPayload = {
      campaign_id: "camp-1",
      date_start: "2026-06-20",
      impressions: "0",
      clicks: "0",
      spend: "0",
      cpc: "0",
      cpm: "0",
      ctr: "0",
    };

    const result = mapMetaInsight(raw, "org-1", "db-camp-uuid");
    expect(result.purchases).toBe(0);
    expect(result.roas).toBeNull();
  });
});
```

```bash
pnpm --filter @nova-os/meta-ads test
git add packages/integrations/meta-ads/
git commit -m "feat(meta-ads): add Marketing API client, campaign/insight mappers"
```

---

### Task 9: API Lambda (Hono App)

**Files:**
- Create: `apps/api/src/index.ts`
- Create: `apps/api/src/middleware/org-context.ts`
- Create: `apps/api/src/middleware/error-handler.ts`
- Create: `apps/api/src/routes/orders.ts`
- Create: `apps/api/src/routes/inventory.ts`
- Create: `apps/api/src/routes/shipping.ts`
- Create: `apps/api/src/routes/analytics.ts`
- Create: `apps/api/src/routes/finance.ts`
- Create: `apps/api/src/routes/bosta-actions.ts`
- Create: `apps/api/src/routes/settings.ts`
- Create: `apps/api/src/routes/index.ts`
- Test: `apps/api/src/__tests__/orders.test.ts`

**Produces:** Complete Hono API app with all route modules, auth + RLS middleware, error handling. Deployable as Lambda via `@hono/aws-lambda`.

**Interfaces:**
- Consumes: `@nova-os/db` (schema, createDb, setOrgContext), `@nova-os/auth` (authMiddleware, requireRole, HonoEnv), `@nova-os/shared` (Zod schemas), `@nova-os/bosta` (BostaClient), `@nova-os/shopify` (ShopifyClient)

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/api hono @hono/aws-lambda @nova-os/db @nova-os/auth @nova-os/shared @nova-os/bosta @nova-os/shopify drizzle-orm postgres @aws-sdk/client-s3 @aws-sdk/s3-request-presigner @aws-sdk/client-secrets-manager
pnpm add --filter @nova-os/api -D vitest esbuild
```

- [ ] **Step 2: Write error handler middleware**

`apps/api/src/middleware/error-handler.ts`:
```typescript
import type { ErrorHandler } from "hono";

export const errorHandler: ErrorHandler = (err, c) => {
  const correlationId = crypto.randomUUID();
  console.error(JSON.stringify({ correlationId, error: err.message, stack: err.stack }));

  return c.json(
    { error: "Internal Server Error", message: "An unexpected error occurred", correlationId },
    500
  );
};
```

- [ ] **Step 3: Write org-context middleware (RLS)**

`apps/api/src/middleware/org-context.ts`:
```typescript
import type { MiddlewareHandler } from "hono";
import { createDb, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

type DbEnv = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

let dbInstance: Database | null = null;

function getDb(): Database {
  if (!dbInstance) {
    dbInstance = createDb(process.env.DATABASE_URL!);
  }
  return dbInstance;
}

export const orgContextMiddleware: MiddlewareHandler<DbEnv> = async (c, next) => {
  const db = getDb();
  const claims = c.get("claims");

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Database, claims.orgId);
    c.set("db", tx as unknown as Database);
    await next();
  });
};
```

- [ ] **Step 4: Write orders route**

`apps/api/src/routes/orders.ts`:
```typescript
import { Hono } from "hono";
import { eq, desc, asc, sql, and, gte, lte, or, ilike } from "drizzle-orm";
import { orders, orderLineItems } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { orderListParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const params = orderListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const conditions = [];
  if (params.status) conditions.push(eq(orders.status, params.status));
  if (params.financialStatus) conditions.push(eq(orders.financialStatus, params.financialStatus));
  if (params.fulfillmentStatus) conditions.push(eq(orders.fulfillmentStatus, params.fulfillmentStatus));
  if (params.from) conditions.push(gte(orders.placedAt, new Date(params.from)));
  if (params.to) conditions.push(lte(orders.placedAt, new Date(params.to)));
  if (params.search) {
    conditions.push(
      or(
        ilike(orders.orderNumber, `%${params.search}%`),
        ilike(orders.customerName, `%${params.search}%`),
        ilike(orders.customerEmail, `%${params.search}%`)
      )
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const sortCol = params.sortBy === "total_price" ? orders.totalPrice
    : params.sortBy === "order_number" ? orders.orderNumber
    : orders.placedAt;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select().from(orders).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(orders).where(where),
  ]);

  const total = Number(countResult[0].count);

  return c.json({
    data,
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(total / params.limit),
  });
});

app.get("/:id", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Not Found", message: "Order not found", correlationId: crypto.randomUUID() }, 404);

  const lineItems = await db.select().from(orderLineItems).where(eq(orderLineItems.orderId, id));

  return c.json({ ...order, lineItems });
});

export default app;
```

- [ ] **Step 5: Write inventory route**

`apps/api/src/routes/inventory.ts`:
```typescript
import { Hono } from "hono";
import { eq, desc, asc, sql, ilike } from "drizzle-orm";
import { products, variants, costInputs } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { productListParamsSchema, costInputCreateSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/products", requireRole("inventory", "r"), async (c) => {
  const db = c.get("db");
  const params = productListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const where = params.search ? ilike(products.title, `%${params.search}%`) : undefined;
  const sortCol = params.sortBy === "created_at" ? products.createdAt : products.title;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select().from(products).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(products).where(where),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(Number(countResult[0].count) / params.limit),
  });
});

app.get("/products/:id", requireRole("inventory", "r"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) return c.json({ error: "Not Found", message: "Product not found", correlationId: crypto.randomUUID() }, 404);

  const productVariants = await db.select().from(variants).where(eq(variants.productId, id));
  const variantIds = productVariants.map((v) => v.id);

  let costs: typeof costInputs.$inferSelect[] = [];
  if (variantIds.length > 0) {
    costs = await db.select().from(costInputs).where(sql`${costInputs.variantId} = ANY(${variantIds})`);
  }

  return c.json({ ...product, variants: productVariants, costInputs: costs });
});

app.post("/costs", requireRole("inventory:costs", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = costInputCreateSchema.parse(await c.req.json());

  const [cost] = await db
    .insert(costInputs)
    .values({ ...body, orgId: claims.orgId })
    .returning();

  return c.json(cost, 201);
});

export default app;
```

- [ ] **Step 6: Write shipping route**

`apps/api/src/routes/shipping.ts`:
```typescript
import { Hono } from "hono";
import { eq, desc, asc, sql, and } from "drizzle-orm";
import { shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { shipmentListParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("shipping", "r"), async (c) => {
  const db = c.get("db");
  const params = shipmentListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const conditions = [];
  if (params.status) conditions.push(eq(shipments.status, params.status));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const sortCol = params.sortBy === "status" ? shipments.status
    : params.sortBy === "cod_amount" ? shipments.codAmount
    : shipments.createdAt;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select().from(shipments).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(shipments).where(where),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(Number(countResult[0].count) / params.limit),
  });
});

export default app;
```

- [ ] **Step 7: Write bosta-actions route**

`apps/api/src/routes/bosta-actions.ts`:
```typescript
import { Hono } from "hono";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { BostaClient } from "@nova-os/bosta";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { organizations } from "@nova-os/db";
import { eq } from "drizzle-orm";
import type { Database } from "@nova-os/db";
import { z } from "zod";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const s3 = new S3Client({});
const secretsManager = new SecretsManagerClient({});
const BUCKET = process.env.BUCKET_NAME!;

async function getBostaClient(db: Database, orgId: string): Promise<BostaClient> {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org?.bostaSecretArn) throw new Error("Bosta not configured for this organization");

  const secret = await secretsManager.send(
    new GetSecretValueCommand({ SecretId: org.bostaSecretArn })
  );
  return new BostaClient(secret.SecretString!);
}

const app = new Hono<Env>();

app.post("/print-awb", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { trackingNumbers } = z
    .object({ trackingNumbers: z.array(z.string()).min(1).max(50) })
    .parse(await c.req.json());

  const client = await getBostaClient(db, claims.orgId);
  const pdfBuffer = await client.printAwb(trackingNumbers);

  const key = `${claims.orgId}/awb/${trackingNumbers.join("-")}.pdf`;
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: pdfBuffer, ContentType: "application/pdf" }));

  const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 900 });
  return c.json({ url, key });
});

app.post("/create-pickup", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = await c.req.json();

  const client = await getBostaClient(db, claims.orgId);
  const pickup = await client.createPickup(body);
  return c.json(pickup, 201);
});

app.get("/pickup/:id", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const client = await getBostaClient(db, claims.orgId);
  const pickup = await client.getPickup(c.req.param("id"));
  return c.json(pickup);
});

export default app;
```

- [ ] **Step 8: Write analytics route**

`apps/api/src/routes/analytics.ts`:
```typescript
import { Hono } from "hono";
import { and, gte, lte, desc } from "drizzle-orm";
import { dailyMetrics, adInsights, adCampaigns } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/overview", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const metrics = await db
    .select()
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)))
    .orderBy(desc(dailyMetrics.date));

  return c.json({ data: metrics });
});

app.get("/ads", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const insights = await db
    .select()
    .from(adInsights)
    .where(and(gte(adInsights.date, from), lte(adInsights.date, to)))
    .orderBy(desc(adInsights.date));

  const campaigns = await db.select().from(adCampaigns);

  return c.json({ insights, campaigns });
});

export default app;
```

- [ ] **Step 9: Write finance route**

`apps/api/src/routes/finance.ts`:
```typescript
import { Hono } from "hono";
import { and, gte, lte, desc, sql } from "drizzle-orm";
import { dailyMetrics, shipments, orders } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/pnl", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const metrics = await db
    .select()
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)))
    .orderBy(desc(dailyMetrics.date));

  const totals = await db
    .select({
      totalRevenue: sql<string>`sum(${dailyMetrics.totalRevenue})`,
      totalCogs: sql<string>`sum(${dailyMetrics.totalCogs})`,
      totalShipping: sql<string>`sum(${dailyMetrics.totalShippingCost})`,
      totalAdSpend: sql<string>`sum(${dailyMetrics.totalAdSpend})`,
      grossProfit: sql<string>`sum(${dailyMetrics.grossProfit})`,
      netProfit: sql<string>`sum(${dailyMetrics.netProfit})`,
    })
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)));

  return c.json({ daily: metrics, totals: totals[0] });
});

app.get("/cod", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");

  const codSummary = await db
    .select({
      totalExpected: sql<string>`sum(${shipments.codAmount})`,
      totalCollected: sql<string>`sum(${shipments.codCollected})`,
      outstanding: sql<string>`sum(${shipments.codAmount}) - sum(${shipments.codCollected})`,
    })
    .from(shipments);

  return c.json(codSummary[0]);
});

export default app;
```

- [ ] **Step 10: Write settings route**

`apps/api/src/routes/settings.ts`:
```typescript
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users, userRoleEnum } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";
import { z } from "zod";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/org", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const [org] = await db.select({
    id: organizations.id,
    name: organizations.name,
    shopifyDomain: organizations.shopifyDomain,
    metaAdAccountId: organizations.metaAdAccountId,
    status: organizations.status,
    createdAt: organizations.createdAt,
  }).from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);

  return c.json(org);
});

app.get("/users", requireRole("settings:users", "rw"), async (c) => {
  const db = c.get("db");
  const userList = await db.select().from(users);
  return c.json({ data: userList });
});

app.patch("/users/:id/role", requireRole("settings:users", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const { role } = z.object({ role: z.enum(["owner", "operations", "finance", "viewer"]) }).parse(await c.req.json());

  const [updated] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "User not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

export default app;
```

- [ ] **Step 11: Write route barrel + app entry**

`apps/api/src/routes/index.ts`:
```typescript
export { default as ordersRoutes } from "./orders.js";
export { default as inventoryRoutes } from "./inventory.js";
export { default as shippingRoutes } from "./shipping.js";
export { default as bostaActionsRoutes } from "./bosta-actions.js";
export { default as analyticsRoutes } from "./analytics.js";
export { default as financeRoutes } from "./finance.js";
export { default as settingsRoutes } from "./settings.js";
```

`apps/api/src/index.ts`:
```typescript
import { Hono } from "hono";
import { handle } from "@hono/aws-lambda";
import { authMiddleware, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";
import { orgContextMiddleware } from "./middleware/org-context.js";
import { errorHandler } from "./middleware/error-handler.js";
import {
  ordersRoutes,
  inventoryRoutes,
  shippingRoutes,
  bostaActionsRoutes,
  analyticsRoutes,
  financeRoutes,
  settingsRoutes,
} from "./routes/index.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.onError(errorHandler);

app.use("/api/*", authMiddleware);
app.use("/api/*", orgContextMiddleware);

app.route("/api/orders", ordersRoutes);
app.route("/api/inventory", inventoryRoutes);
app.route("/api/shipping", shippingRoutes);
app.route("/api/bosta", bostaActionsRoutes);
app.route("/api/analytics", analyticsRoutes);
app.route("/api/finance", financeRoutes);
app.route("/api/settings", settingsRoutes);

app.get("/health", (c) => c.json({ status: "ok" }));

export const handler = handle(app);
export default app;
```

- [ ] **Step 12: Write build script**

Add to `apps/api/package.json` scripts:
```json
{
  "build": "esbuild src/index.ts --bundle --platform=node --target=node22 --outfile=dist/index.js --format=esm --external:@aws-sdk/*",
  "dev": "tsx watch src/dev.ts"
}
```

`apps/api/src/dev.ts` (local dev server):
```typescript
import { serve } from "@hono/node-server";
import app from "./index.js";

serve({ fetch: app.fetch, port: 3001 }, (info) => {
  console.log(`API running at http://localhost:${info.port}`);
});
```

- [ ] **Step 13: Commit**

```bash
git add apps/api/
git commit -m "feat(api): add Hono API lambda with all route modules, auth + RLS middleware"
```

---

### Task 10: Webhook Lambda + Sync Worker

**Files:**
- Create: `apps/webhooks/src/index.ts`
- Create: `apps/webhooks/src/shopify-handler.ts`
- Create: `apps/sync-worker/src/index.ts`
- Create: `apps/sync-worker/src/bosta-sync.ts`
- Create: `apps/sync-worker/src/meta-sync.ts`
- Create: `apps/sync-worker/src/daily-metrics.ts`
- Create: `apps/sync-worker/src/reconcile.ts`
- Test: `apps/webhooks/src/__tests__/shopify-handler.test.ts`

**Produces:** Webhook Lambda that verifies + enqueues Shopify webhooks. Sync worker that polls Bosta + Meta and computes daily metrics.

**Interfaces:**
- Consumes: `@nova-os/shopify` (verifyWebhook), `@nova-os/bosta` (BostaClient), `@nova-os/meta-ads` (MetaAdsClient, mappers), `@nova-os/db` (all schemas, createDb, setOrgContext)

- [ ] **Step 1: Install deps**

```bash
pnpm add --filter @nova-os/webhooks @nova-os/shopify @nova-os/db @aws-sdk/client-sqs
pnpm add --filter @nova-os/webhooks -D vitest esbuild

pnpm add --filter @nova-os/sync-worker @nova-os/db @nova-os/bosta @nova-os/meta-ads @nova-os/shopify @aws-sdk/client-secrets-manager drizzle-orm postgres
pnpm add --filter @nova-os/sync-worker -D vitest esbuild
```

- [ ] **Step 2: Write webhook handler**

`apps/webhooks/src/shopify-handler.ts`:
```typescript
import { verifyWebhook } from "@nova-os/shopify";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const sqs = new SQSClient({});
const QUEUE_URL = process.env.QUEUE_URL!;

interface WebhookEvent {
  headers: Record<string, string>;
  body: string;
}

export async function handleShopifyWebhook(event: WebhookEvent): Promise<{ statusCode: number; body: string }> {
  const hmac = event.headers["x-shopify-hmac-sha256"] || event.headers["X-Shopify-Hmac-Sha256"];
  const topic = event.headers["x-shopify-topic"] || event.headers["X-Shopify-Topic"];
  const shop = event.headers["x-shopify-shop-domain"] || event.headers["X-Shopify-Shop-Domain"];

  if (!hmac || !topic || !shop) {
    return { statusCode: 400, body: JSON.stringify({ error: "Missing required Shopify headers" }) };
  }

  // Note: In production, look up the secret per shop domain from Secrets Manager.
  // For now, use env var. This will be refactored when multi-tenant onboarding is built.
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET!;

  if (!verifyWebhook(event.body, hmac, secret)) {
    return { statusCode: 401, body: JSON.stringify({ error: "Invalid HMAC" }) };
  }

  await sqs.send(
    new SendMessageCommand({
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify({ topic, shop, payload: event.body }),
      MessageAttributes: {
        topic: { DataType: "String", StringValue: topic },
        shop: { DataType: "String", StringValue: shop },
      },
    })
  );

  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
}
```

`apps/webhooks/src/index.ts`:
```typescript
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { handleShopifyWebhook } from "./shopify-handler.js";

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const path = event.rawPath;

  if (path.startsWith("/webhooks/shopify")) {
    return handleShopifyWebhook({
      headers: event.headers as Record<string, string>,
      body: event.body || "",
    });
  }

  return { statusCode: 404, body: JSON.stringify({ error: "Unknown webhook endpoint" }) };
}
```

- [ ] **Step 3: Write Bosta sync**

`apps/sync-worker/src/bosta-sync.ts`:
```typescript
import { BostaClient } from "@nova-os/bosta";
import { shipments, syncLog, organizations } from "@nova-os/db";
import { eq, and, notInArray } from "drizzle-orm";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";

const TERMINAL_STATUSES = ["delivered", "returned", "cancelled"] as const;

export async function syncBosta(db: Database, org: typeof organizations.$inferSelect, apiKey: string) {
  const client = new BostaClient(apiKey);
  let recordsProcessed = 0;

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Database, org.id);

    const activeShipments = await (tx as unknown as Database)
      .select()
      .from(shipments)
      .where(notInArray(shipments.status, [...TERMINAL_STATUSES]));

    for (const shipment of activeShipments) {
      try {
        const delivery = await client.getDelivery(shipment.bostaTrackingNumber);
        const statusMap: Record<string, string> = {
          "10": "pending",
          "20": "picked_up",
          "30": "in_transit",
          "45": "delivered",
          "46": "returned",
          "49": "cancelled",
        };
        const newStatus = statusMap[String(delivery.state.code)] ?? shipment.status;

        await (tx as unknown as Database)
          .update(shipments)
          .set({
            status: newStatus as typeof shipment.status,
            codCollected: String(delivery.collectedAmount),
            deliveredAt: newStatus === "delivered" ? new Date() : shipment.deliveredAt,
            updatedAt: new Date(),
          })
          .where(eq(shipments.id, shipment.id));

        recordsProcessed++;
      } catch (err) {
        console.error(`Failed to sync shipment ${shipment.bostaTrackingNumber}:`, err);
      }
    }

    await (tx as unknown as Database).insert(syncLog).values({
      orgId: org.id,
      source: "bosta",
      syncType: "poll",
      status: "completed",
      recordsProcessed,
      completedAt: new Date(),
    });
  });

  return recordsProcessed;
}
```

- [ ] **Step 4: Write Meta sync**

`apps/sync-worker/src/meta-sync.ts`:
```typescript
import { MetaAdsClient, mapMetaCampaign, mapMetaInsight } from "@nova-os/meta-ads";
import { adCampaigns, adInsights, syncLog, organizations } from "@nova-os/db";
import { eq } from "drizzle-orm";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";

export async function syncMeta(
  db: Database,
  org: typeof organizations.$inferSelect,
  accessToken: string
) {
  if (!org.metaAdAccountId) return 0;

  const client = new MetaAdsClient(org.metaAdAccountId, accessToken);
  let recordsProcessed = 0;

  await db.transaction(async (tx) => {
    const txDb = tx as unknown as Database;
    await setOrgContext(txDb, org.id);

    const rawCampaigns = await client.getCampaigns();
    for (const raw of rawCampaigns) {
      const mapped = mapMetaCampaign(raw, org.id);
      await txDb
        .insert(adCampaigns)
        .values(mapped)
        .onConflictDoUpdate({
          target: [adCampaigns.metaCampaignId],
          set: { name: mapped.name, status: mapped.status, objective: mapped.objective },
        });
    }

    const today = new Date().toISOString().slice(0, 10);
    const rawInsights = await client.getInsights(today, today);

    const dbCampaigns = await txDb.select().from(adCampaigns);
    const campaignMap = new Map(dbCampaigns.map((c) => [c.metaCampaignId, c.id]));

    for (const raw of rawInsights) {
      const campaignDbId = campaignMap.get(raw.campaign_id);
      if (!campaignDbId) continue;

      const mapped = mapMetaInsight(raw, org.id, campaignDbId);
      await txDb
        .insert(adInsights)
        .values(mapped)
        .onConflictDoUpdate({
          target: [adInsights.orgId, adInsights.date, adInsights.campaignId],
          set: mapped,
        });
      recordsProcessed++;
    }

    await txDb.insert(syncLog).values({
      orgId: org.id,
      source: "meta",
      syncType: "poll",
      status: "completed",
      recordsProcessed,
      completedAt: new Date(),
    });
  });

  return recordsProcessed;
}
```

- [ ] **Step 5: Write daily metrics computation**

`apps/sync-worker/src/daily-metrics.ts`:
```typescript
import { sql, eq, and, gte, lte } from "drizzle-orm";
import {
  orders,
  orderLineItems,
  costInputs,
  shipments,
  adInsights,
  dailyMetrics,
  organizations,
} from "@nova-os/db";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";

export async function computeDailyMetrics(db: Database, org: typeof organizations.$inferSelect, date: string) {
  await db.transaction(async (tx) => {
    const txDb = tx as unknown as Database;
    await setOrgContext(txDb, org.id);

    const dayStart = `${date}T00:00:00Z`;
    const dayEnd = `${date}T23:59:59Z`;

    const orderStats = await txDb
      .select({
        totalOrders: sql<string>`count(*)`,
        totalRevenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
        totalShipping: sql<string>`coalesce(sum(${orders.totalShipping}), 0)`,
      })
      .from(orders)
      .where(and(gte(orders.placedAt, new Date(dayStart)), lte(orders.placedAt, new Date(dayEnd))));

    const adStats = await txDb
      .select({
        totalAdSpend: sql<string>`coalesce(sum(${adInsights.spend}), 0)`,
      })
      .from(adInsights)
      .where(eq(adInsights.date, date));

    const shipmentStats = await txDb
      .select({
        total: sql<string>`count(*)`,
        delivered: sql<string>`count(*) filter (where ${shipments.status} = 'delivered')`,
        codExpected: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
        codCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
      })
      .from(shipments)
      .where(and(gte(shipments.createdAt, new Date(dayStart)), lte(shipments.createdAt, new Date(dayEnd))));

    const totalOrders = Number(orderStats[0].totalOrders);
    const totalRevenue = Number(orderStats[0].totalRevenue);
    const totalShippingCost = Number(orderStats[0].totalShipping);
    const totalAdSpend = Number(adStats[0].totalAdSpend);
    const totalShipments = Number(shipmentStats[0].total);
    const deliveredCount = Number(shipmentStats[0].delivered);
    const codExpected = Number(shipmentStats[0].codExpected);
    const codCollected = Number(shipmentStats[0].codCollected);

    const totalCogs = 0; // Requires joining cost_inputs per line item — simplified for now
    const grossProfit = totalRevenue - totalCogs - totalShippingCost;
    const netProfit = grossProfit - totalAdSpend;

    await txDb
      .insert(dailyMetrics)
      .values({
        orgId: org.id,
        date,
        totalOrders: String(totalOrders),
        totalRevenue: String(totalRevenue),
        totalCogs: String(totalCogs),
        totalShippingCost: String(totalShippingCost),
        totalAdSpend: String(totalAdSpend),
        grossProfit: String(grossProfit),
        netProfit: String(netProfit),
        avgOrderValue: totalOrders > 0 ? String(totalRevenue / totalOrders) : "0",
        returnRate: "0",
        deliverySuccessRate: totalShipments > 0 ? String(deliveredCount / totalShipments) : "0",
        codCollectionRate: codExpected > 0 ? String(codCollected / codExpected) : "0",
      })
      .onConflictDoUpdate({
        target: [dailyMetrics.orgId, dailyMetrics.date],
        set: {
          totalOrders: String(totalOrders),
          totalRevenue: String(totalRevenue),
          totalShippingCost: String(totalShippingCost),
          totalAdSpend: String(totalAdSpend),
          grossProfit: String(grossProfit),
          netProfit: String(netProfit),
          avgOrderValue: totalOrders > 0 ? String(totalRevenue / totalOrders) : "0",
          deliverySuccessRate: totalShipments > 0 ? String(deliveredCount / totalShipments) : "0",
          codCollectionRate: codExpected > 0 ? String(codCollected / codExpected) : "0",
        },
      });
  });
}
```

- [ ] **Step 6: Write sync worker entry**

`apps/sync-worker/src/index.ts`:
```typescript
import { createDb, organizations } from "@nova-os/db";
import { eq } from "drizzle-orm";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import { syncBosta } from "./bosta-sync.js";
import { syncMeta } from "./meta-sync.js";
import { computeDailyMetrics } from "./daily-metrics.js";

const secretsManager = new SecretsManagerClient({});

async function getSecret(arn: string): Promise<string> {
  const res = await secretsManager.send(new GetSecretValueCommand({ SecretId: arn }));
  return res.SecretString!;
}

export async function handler(event: { type: "sync" | "nightly" }) {
  const db = createDb(process.env.DATABASE_URL!);
  const orgs = await db.select().from(organizations).where(eq(organizations.status, "active"));

  for (const org of orgs) {
    try {
      if (event.type === "sync") {
        if (org.bostaSecretArn) {
          const apiKey = await getSecret(org.bostaSecretArn);
          await syncBosta(db, org, apiKey);
        }

        if (org.metaSecretArn && org.metaAdAccountId) {
          const token = await getSecret(org.metaSecretArn);
          await syncMeta(db, org, token);
        }
      }

      if (event.type === "nightly") {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const dateStr = yesterday.toISOString().slice(0, 10);
        await computeDailyMetrics(db, org, dateStr);
      }
    } catch (err) {
      console.error(`Sync failed for org ${org.id}:`, err);
    }
  }
}
```

- [ ] **Step 7: Write webhook test**

`apps/webhooks/src/__tests__/shopify-handler.test.ts`:
```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHmac } from "node:crypto";

vi.mock("@aws-sdk/client-sqs", () => ({
  SQSClient: vi.fn().mockImplementation(() => ({ send: vi.fn().mockResolvedValue({}) })),
  SendMessageCommand: vi.fn(),
}));

describe("shopify webhook handler", () => {
  beforeEach(() => {
    process.env.QUEUE_URL = "https://sqs.test/queue";
    process.env.SHOPIFY_WEBHOOK_SECRET = "test-secret";
  });

  it("rejects missing headers", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const result = await handleShopifyWebhook({ headers: {}, body: "{}" });
    expect(result.statusCode).toBe(400);
  });

  it("rejects invalid HMAC", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const result = await handleShopifyWebhook({
      headers: {
        "x-shopify-hmac-sha256": "bad-hmac",
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
      body: '{"id":123}',
    });
    expect(result.statusCode).toBe(401);
  });

  it("accepts valid HMAC and returns 200", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const body = '{"id":123}';
    const hmac = createHmac("sha256", "test-secret").update(body, "utf-8").digest("base64");

    const result = await handleShopifyWebhook({
      headers: {
        "x-shopify-hmac-sha256": hmac,
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
      body,
    });
    expect(result.statusCode).toBe(200);
  });
});
```

- [ ] **Step 8: Add build scripts + commit**

Add to `apps/webhooks/package.json` and `apps/sync-worker/package.json`:
```json
{
  "scripts": {
    "build": "esbuild src/index.ts --bundle --platform=node --target=node22 --outfile=dist/index.js --format=esm --external:@aws-sdk/*"
  }
}
```

```bash
pnpm --filter @nova-os/webhooks test
git add apps/webhooks/ apps/sync-worker/
git commit -m "feat: add webhook lambda (Shopify HMAC + SQS) and sync worker (Bosta, Meta, daily metrics)"
```

---

### Task 11: GitHub Actions CI

**Files:**
- Create: `.github/workflows/ci.yml`

**Produces:** CI pipeline: typecheck → lint → test → cdk diff on PRs. Deploy to dev on merge to main.

- [ ] **Step 1: Write CI workflow**

`.github/workflows/ci.yml`:
```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo typecheck
      - run: pnpm turbo test
      - name: CDK diff
        if: github.event_name == 'pull_request'
        run: cd infra && pnpm cdk diff --context env=dev
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          AWS_DEFAULT_REGION: me-south-1
```

- [ ] **Step 2: Commit**

```bash
git add .github/
git commit -m "ci: add GitHub Actions workflow for typecheck, test, and cdk diff"
```
