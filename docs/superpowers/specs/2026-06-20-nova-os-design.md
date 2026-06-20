# Nova OS — Design Specification

**Date:** 2026-06-20
**Status:** Approved
**Tenant:** Multi-tenant (Azalee is first customer)

---

## 1. Overview

Nova OS is a multi-tenant e-commerce operations platform that unifies Shopify order data, Bosta shipping logistics, and Meta Ads performance into a single dashboard. It provides inventory management, financial tracking, and analytics for e-commerce businesses operating in Egypt.

### Key decisions

| Decision | Choice |
|----------|--------|
| Stack | AWS-native: Cognito + API Gateway + Lambda + Aurora Serverless v2 + S3 |
| IaC | AWS CDK (TypeScript) |
| Backend | Lambda-lith (Hono framework) + Drizzle ORM |
| Frontend | Next.js 15 (App Router) on Amplify Hosting |
| Tenancy | Multi-tenant from day 1, RLS by org_id |
| Roles | Owner / Operations / Finance / Viewer |
| Region | me-south-1 (Bahrain) |
| Environments | dev + prod |
| Repo location | ~/Documents/GitHub/nova-os/ |

---

## 2. Architecture

```
                              ┌─────────────────────┐
                              │  Amplify Hosting     │
                              │  Next.js 15 (App R)  │
                              └──────────┬───────────┘
                                         │ HTTPS (Bearer JWT)
                                         ▼
                          ┌──────────────────────────┐
                          │   API Gateway (HTTP API)  │
                          │   Cognito JWT authorizer  │
                          └──────────────┬────────────┘
                                         │
                  ┌──────────────────────┼──────────────────────┐
                  ▼                      ▼                      ▼
        ┌───────────────────┐  ┌───────────────────┐  ┌──────────────────┐
        │  api-lambda       │  │  webhook-lambda   │  │  sync-worker     │
        │  (lambda-lith,    │  │  (Shopify/Bosta)  │  │  (EventBridge    │
        │   Hono + Drizzle) │  │   /webhooks/*     │  │   schedule 15m)  │
        └─────────┬─────────┘  └────────┬──────────┘  └────────┬─────────┘
                  │                     │                      │
                  └──────────┬──────────┴──────────────────────┘
                             ▼
                   ┌──────────────────┐         ┌──────────────────┐
                   │   RDS Proxy      │         │   S3 (PDFs)      │
                   └────────┬─────────┘         │   AWBs, invoices │
                            ▼                   └──────────────────┘
                  ┌────────────────────┐
                  │  Aurora Serverless │
                  │   v2 (Postgres)    │
                  │  RLS by org_id     │
                  └────────────────────┘
```

### Three Lambda functions

- **api-lambda** — Hono app behind API Gateway. All REST endpoints organized by domain modules: orders, inventory, bosta, shopify, meta, analytics, finance, settings.
- **webhook-lambda** — Inbound Shopify + Bosta webhooks. Verifies HMAC, enqueues to SQS, returns 200 immediately (within Shopify's 5s timeout). SQS triggers api-lambda for actual DB writes.
- **sync-worker** — EventBridge cron every 15 min for Meta Ads + Bosta polling sync. Nightly jobs for daily_metrics computation and Shopify reconciliation.

### Auth flow

1. Cognito User Pool with 4 groups: owner, operations, finance, viewer
2. ID token carries `org_id` + `role` custom claims
3. API Gateway Cognito JWT authorizer validates token before Lambda invocation
4. Lambda middleware extracts `org_id` from verified JWT
5. `SET LOCAL app.current_org = '<org_id>'` inside transaction
6. RLS policies enforce tenant isolation at Postgres level
7. Application middleware checks `role` claim per route for authorization

---

## 3. Repo Layout

```
nova-os/
├── apps/
│   ├── web/                    # Next.js 15 frontend (App Router)
│   ├── api/                    # api-lambda (Hono)
│   ├── webhooks/               # webhook-lambda
│   └── sync-worker/            # scheduled sync Lambda
├── packages/
│   ├── db/                     # Drizzle schema, migrations, client
│   ├── shared/                 # Zod schemas, shared types, domain models
│   ├── integrations/
│   │   ├── shopify/            # Client + types + webhook validators
│   │   ├── bosta/              # Client + types
│   │   └── meta-ads/           # Marketing API client
│   └── auth/                   # Cognito helpers, JWT verification, role guards
├── infra/                      # AWS CDK (TypeScript)
│   ├── bin/nova-os.ts          # CDK app entry
│   ├── lib/
│   │   ├── network-stack.ts    # VPC, subnets, NAT
│   │   ├── data-stack.ts       # Aurora Serverless v2, RDS Proxy, S3
│   │   ├── auth-stack.ts       # Cognito user pool + 4 groups
│   │   ├── api-stack.ts        # API Gateway + api-lambda
│   │   ├── webhook-stack.ts    # webhook-lambda + SQS
│   │   ├── worker-stack.ts     # sync-worker + EventBridge schedules
│   │   └── frontend-stack.ts   # Amplify Hosting for Next.js
│   └── cdk.json
├── docs/
│   └── superpowers/specs/
├── .github/workflows/
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

Monorepo managed with **pnpm workspaces** + **Turborepo** for build orchestration.

Two CDK environments: `NovaOs-Dev-*` and `NovaOs-Prod-*`.

---

## 4. Data Model

### Tenant & Auth

| Table | Key columns | Notes |
|-------|------------|-------|
| `organizations` | `id` (uuid PK), `name`, `shopify_domain`, `shopify_secret_arn`, `bosta_secret_arn`, `meta_secret_arn`, `meta_ad_account_id`, `status`, `created_at` | Tenant root. Credential ARNs point to Secrets Manager. |
| `users` | `id` (uuid PK), `org_id` (FK), `cognito_sub`, `email`, `role` (enum: owner/operations/finance/viewer), `created_at` | Maps Cognito identity to org + role. |

### E-commerce core (Shopify webhooks)

| Table | Key columns | Notes |
|-------|------------|-------|
| `products` | `id`, `org_id`, `shopify_product_id`, `title`, `status`, `vendor`, `product_type`, `created_at`, `updated_at` | Synced from Shopify. |
| `variants` | `id`, `org_id`, `product_id` (FK), `shopify_variant_id`, `sku`, `title`, `price`, `compare_at_price`, `inventory_quantity`, `barcode` | One product → many variants. |
| `cost_inputs` | `id`, `org_id`, `variant_id` (FK), `unit_cost`, `shipping_cost`, `packaging_cost`, `effective_date` | Manual input by Operations. Multiple per variant for cost history. |
| `orders` | `id`, `org_id`, `shopify_order_id`, `order_number`, `status`, `financial_status`, `fulfillment_status`, `customer_name`, `customer_email`, `customer_phone`, `total_price`, `subtotal_price`, `total_discounts`, `total_shipping`, `currency`, `placed_at`, `created_at`, `updated_at` | ~150/day for Azalee. |
| `order_line_items` | `id`, `org_id`, `order_id` (FK), `variant_id` (FK nullable), `shopify_line_item_id`, `title`, `sku`, `quantity`, `unit_price`, `total_discount`, `total_price` | ~2-3 items per order avg. |
| `refunds_returns` | `id`, `org_id`, `order_id` (FK), `shopify_refund_id`, `reason`, `amount`, `status`, `refunded_at`, `created_at` | Triggered by Shopify refund webhooks. |

### Shipping (Bosta sync)

| Table | Key columns | Notes |
|-------|------------|-------|
| `shipments` | `id`, `org_id`, `order_id` (FK), `bosta_tracking_number`, `bosta_delivery_id`, `status` (enum: pending/picked_up/in_transit/delivered/returned/cancelled), `cod_amount`, `cod_collected`, `awb_pdf_s3_key`, `shipped_at`, `delivered_at`, `created_at`, `updated_at` | 150/day. Polled from Bosta every 15 min. |

### Ads (Meta sync)

| Table | Key columns | Notes |
|-------|------------|-------|
| `ad_campaigns` | `id`, `org_id`, `meta_campaign_id`, `name`, `status`, `objective`, `created_at` | Parent grouping. |
| `ad_insights` | `id`, `org_id`, `campaign_id` (FK), `date`, `impressions`, `clicks`, `spend`, `cpc`, `cpm`, `ctr`, `purchases`, `purchase_value`, `roas`, `created_at` | Daily granularity. Synced every 15 min for today, backfilled nightly. |

### Analytics (materialized daily)

| Table | Key columns | Notes |
|-------|------------|-------|
| `daily_metrics` | `id`, `org_id`, `date`, `total_orders`, `total_revenue`, `total_cogs`, `total_shipping_cost`, `total_ad_spend`, `gross_profit`, `net_profit`, `avg_order_value`, `return_rate`, `delivery_success_rate`, `cod_collection_rate`, `created_at` | Computed nightly by sync-worker. Powers Owner dashboard. |

### System

| Table | Key columns | Notes |
|-------|------------|-------|
| `sync_log` | `id`, `org_id`, `source` (enum: shopify/bosta/meta), `sync_type` (enum: webhook/poll/backfill), `status`, `records_processed`, `error_message`, `started_at`, `completed_at` | Audit trail for sync debugging. |

### Row-Level Security

Every data table has `org_id NOT NULL` + FK to `organizations`. RLS enforced at Postgres level:

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON orders
  USING (org_id = current_setting('app.current_org')::uuid);
```

Lambda sets `SET LOCAL app.current_org = '<org_uuid_from_jwt>'` inside every transaction. Role-based authorization is enforced at the application layer (Hono middleware), not RLS.

### Key indexes

- `orders(org_id, placed_at DESC)` — dashboard queries
- `orders(org_id, shopify_order_id)` UNIQUE — webhook idempotency
- `shipments(org_id, bosta_tracking_number)` UNIQUE — Bosta sync dedup
- `order_line_items(order_id)` — join performance
- `ad_insights(org_id, date, campaign_id)` UNIQUE — upsert on sync
- `daily_metrics(org_id, date)` UNIQUE — one row per org per day
- `variants(org_id, shopify_variant_id)` UNIQUE — Shopify sync dedup

---

## 5. Integrations

### 5A. Shopify Webhooks (real-time)

**Subscribed topics:**

| Topic | Action |
|-------|--------|
| `orders/create` | Insert into `orders` + `order_line_items` |
| `orders/updated` | Update order status, financial_status, fulfillment_status |
| `refunds/create` | Insert into `refunds_returns`, update order `financial_status` |
| `products/create` | Insert into `products` + `variants` |
| `products/update` | Update product/variant fields, inventory_quantity |
| `products/delete` | Soft-delete (set status = archived) |
| `app/uninstalled` | Revoke org credentials, mark org inactive |

**Flow:**

```
Shopify → POST /webhooks/shopify
  → webhook-lambda: verify HMAC-SHA256, resolve org_id from shop domain
  → enqueue to SQS (org_id + topic + payload)
  → return 200 (~50ms)

SQS → api-lambda (event source mapping)
  → SET LOCAL app.current_org
  → upsert order/product/refund
  → log to sync_log
  → on failure: 3 retries → DLQ → CloudWatch alarm
```

**Nightly reconciliation:** Pull last 24h of orders via Shopify REST API, upsert missing (catches dropped webhooks).

### 5B. Bosta Sync (polling every 15 min)

**Sync-worker schedule:**

1. `GET /api/v2/deliveries/analytics/total-deliveries` → aggregate stats
2. For each non-terminal shipment: `GET /api/v2/deliveries/business/{trackingNumber}` → update status, cod_collected, delivered_at
3. `GET /api/v2/businesses/{id}/transactions` → reconcile COD amounts

**User-triggered actions (via api-lambda, Operations role):**

| Endpoint | Bosta API | Action |
|----------|-----------|--------|
| `POST /api/bosta/print-awb` | `POST /api/v2/deliveries/mass-awb` | Generate PDF → S3 → presigned URL |
| `POST /api/bosta/create-pickup` | `POST /api/v2/pickups` | Schedule pickup |
| `GET /api/bosta/pickup/:id` | `GET /api/v2/pickups/{id}` | Get pickup status |

AWB PDFs: `s3://{bucket}/{org_id}/awb/{tracking_number}.pdf`. Served via presigned URLs (15-min TTL).

### 5C. Meta Marketing API (polling every 15 min)

**Sync-worker schedule:**

1. `GET /{ad_account_id}/campaigns` → upsert `ad_campaigns`
2. `GET /{ad_account_id}/insights?level=campaign&time_range=today` → upsert `ad_insights` for today
3. Nightly (02:00): backfill yesterday's `ad_insights` with finalized numbers

Rate limits: 200 calls/hour per ad account. At 96 calls/day we're at <5% quota.

### 5D. Credential management

All API credentials stored in **AWS Secrets Manager**, referenced by ARN from the `organizations` table. Lambda IAM role grants `secretsmanager:GetSecretValue` scoped to `nova-os/*`. Cached in-memory for Lambda warm instance lifetime.

### 5E. Sync resilience

| Concern | Solution |
|---------|----------|
| Shopify webhook drops | Nightly reconciliation via REST API |
| Bosta/Meta API downtime | Exponential backoff (3 attempts). Cursor-based pickup. |
| Duplicate webhooks | UNIQUE constraints + upsert semantics |
| Poison messages | SQS DLQ after 3 retries → CloudWatch alarm |

---

## 6. Frontend

### Page structure

```
(auth)/login, callback
(dashboard)/
  orders/                    # Orders table + detail
  inventory/                 # Products + stock + cost inputs
  shipping/                  # Shipments + AWB print + pickup
  analytics/                 # Overview, ads performance, product performance
  finance/                   # P&L, COD reconciliation, cost management
  settings/                  # Org, integrations, user management
```

### Role-based access matrix

| Page | Owner | Operations | Finance | Viewer |
|------|-------|-----------|---------|--------|
| Orders (list + detail) | RW | RW | R | R |
| Inventory (products + stock) | RW | RW | — | R |
| Inventory (cost inputs) | RW | RW | R | — |
| Shipping (list + status) | RW | RW | R | R |
| Shipping (actions: AWB, pickup) | RW | RW | — | — |
| Analytics (all dashboards) | RW | — | R | R |
| Finance (P&L, COD, costs) | RW | — | RW | R |
| Settings (org + integrations) | RW | — | — | — |
| Settings (user management) | RW | — | — | — |

Enforced at two layers: frontend `RoleGuard` (UX) + backend Hono middleware (real enforcement).

### UI stack

- **shadcn/ui** — component primitives
- **Recharts** — analytics charts
- **TanStack Table** — data tables with sorting, filtering, pagination
- **TanStack Query** — data fetching (30s refetchInterval on dashboards)
- **Tailwind CSS** — styling, dark mode
- **nuqs** — URL search param state for table filters

### UX decisions

- **Role-based landing**: Owner → Analytics, Operations → Orders, Finance → P&L, Viewer → Analytics
- **Real-time feel**: TanStack Query 30s refetchInterval (no WebSockets needed at this scale)
- **PWA**: Service worker for offline shell + web push notifications
- **RTL-ready**: Tailwind logical properties (not blocking i18n)

---

## 7. Security

| Layer | Measure |
|-------|---------|
| Authentication | Cognito User Pool, email + password, optional TOTP MFA. ID token (1h) + refresh token (30d). |
| Transport | HTTPS everywhere, TLS 1.2+, HSTS. |
| Authorization | API Gateway JWT authorizer → Lambda role middleware → Postgres RLS. |
| Secrets | Secrets Manager + KMS encryption. Lambda reads via IAM, never logs credentials. |
| Webhook verification | Shopify: HMAC-SHA256. Bosta: API key header + IP allowlist. |
| S3 access | Private bucket, presigned URLs (15-min TTL). |
| Input validation | Zod schemas shared between frontend and backend. |
| SQL injection | Drizzle parameterized queries. RLS GUC set via parameterized SET LOCAL. |
| XSS | React default escaping + CSP headers. |
| CORS | API Gateway: allow only Amplify frontend domain(s). |
| Rate limiting | API Gateway: 100 req/s burst, 50 req/s sustained. Per-user: 10 req/s. |
| Audit | CloudTrail for AWS calls. sync_log for integration events. |

---

## 8. Error Handling

| Scenario | Strategy |
|----------|----------|
| Lambda unhandled exception | Hono global error handler → 500 with correlation ID. Full stack to CloudWatch. |
| Webhook processing failure | SQS 3 retries → DLQ → CloudWatch alarm → SNS email. |
| Sync worker failure | Per-org error isolation. Logged to sync_log. Retries on next 15-min cycle. |
| External API downtime | Exponential backoff (3 attempts). Dashboard shows "last synced" staleness warning. |
| Aurora connection failure | RDS Proxy handles pooling/failover. Lambda retries once. 503 if RDS Proxy down. |
| Token expired | Frontend: silent refresh via refresh token. Redirect to login if expired. |
| Frontend API errors | Toast for action failures. Error boundaries per route segment with retry. |

---

## 9. Testing

| Type | Tool | Scope |
|------|------|-------|
| Unit | Vitest | Domain logic, Zod schemas, price/COGS calculations, HMAC verification |
| Integration | Vitest + testcontainers | API routes against real Postgres with RLS. Tenant isolation verification. |
| E2E | Playwright | Login → orders → filter → detail. Cost input → metrics recomputation. Role guards. |
| Webhook contract | Vitest | Replay recorded payloads. Idempotency verification. |
| CDK snapshot | Jest | Catch unintended infra drift. |
| CI | GitHub Actions | PR: typecheck → lint → unit + integration → cdk diff. Merge to main: deploy to dev. Manual promotion to prod. |

### Monitoring (production)

- **CloudWatch dashboards**: Lambda duration/errors/throttles, Aurora connections/CPU/storage, API Gateway 4xx/5xx
- **Alarms**: DLQ depth > 0, Lambda error rate > 5%, API 5xx > 1%, Aurora CPU > 80%, sync staleness > 30 min
- **Notifications**: Alarms → SNS email to Owner

---

## 10. Storage & Traffic Estimates

### Storage (per business, 5-year projection)

| Table | Size |
|-------|------|
| orders | 135 MB |
| order_line_items | 135 MB |
| shipments | 110 MB |
| refunds_returns | 12 MB |
| ad_insights | 23 MB |
| daily_metrics | 183 MB |
| products/variants/cost_inputs | 5 MB |
| sync_log | 3 MB |
| **Total DB** | **~1 GB per business** |

S3: 150 shipments/day × 100KB PDF = 15 MB/day → **~27 GB over 5 years** per business.

### Traffic

- Shopify webhooks: ~600/day, 0.007 avg QPS, ~0.1 peak QPS
- Meta sync: 96 calls/day (~12.5 KB each)
- Bosta sync: 96 calls/day (~12 KB each)
- Dashboard users: ~400 requests/day, 0.005 avg QPS, ~0.5 peak QPS

---

## 11. Non-Functional Requirements

| Requirement | Target | How |
|-------------|--------|-----|
| Very low latency | <200ms API p95 | Lambda in me-south-1, RDS Proxy connection pooling, Aurora Serverless v2 |
| Easy UI/UX | Role-based landing pages, minimal clicks | shadcn/ui, TanStack Table, clear navigation |
| High availability | 99.9% uptime | Aurora multi-AZ, Lambda auto-scaling, API Gateway managed |
| Low scalability (1000 users) | Handled by default | Aurora Serverless v2 scales 0.5–8 ACU, Lambda concurrency default (1000) |
| Webhook throughput | <5s response | SQS decoupling, async processing |
