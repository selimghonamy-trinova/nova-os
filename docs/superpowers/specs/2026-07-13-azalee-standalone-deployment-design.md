# Azalee Standalone Deployment — Design

**Date:** 2026-07-13
**Status:** Proposed (awaiting review)
**Branch to deploy:** `2026-06-30-onboarding` (the multi-tenant/roles/RLS line)
**Author:** brainstormed with Claude

---

## 1. Goal

Stand up **one hosted instance dedicated to Azalee** so the team can use Nova OS as their
**real daily operations tool** on live data — and so features can be tested end-to-end **now**,
before the official Shopify/Meta partner apps are approved.

Explicit constraints from the owner:

- It must support **a few named users with roles** (owner / operations / finance / viewer).
- It must be **reliable enough for daily operational use** (real data, not a throwaway sandbox).
- It must be **lightweight** — deliberately **not** the full AWS production model
  (no Lambda, no Aurora Serverless, no API Gateway, no CloudFront, no full CDK).
- Host on a **single AWS Lightsail instance in `me-south-1` (Bahrain)** — closest region to Egypt.

Key enabling insight: **Azalee already has working integration tokens** (`SHOPIFY_ACCESS_TOKEN`,
`BOSTA_API_KEY`, `META_ACCESS_TOKEN`, … in `.env.local`). We seed those directly, mark the org
connected, and **bypass the in-app OAuth wizard**. Therefore the pending official Shopify/Meta
apps are **not a blocker** for Azalee — they only gate the self-service connect flow that *future*
tenants will use.

---

## 2. Two models being compared

This is the crux of the decision. There are two ways to run Nova OS, and they are **the same
codebase and the same branch** — the single-tenant deploy is a *configuration and hosting subset*
of the full SaaS, not a fork. That makes the single-tenant instance a **stepping stone**, not a
dead end.

### Model 1 — Full multi-tenant SaaS (the eventual production target)

Serves many brands at once on the intended cloud-native stack.

- **Compute:** Hono API on **AWS Lambda** (via `handle(app)`), fronted by API Gateway.
- **DB:** **Aurora Serverless v2** Postgres, RLS enforced per request (`SET LOCAL app.current_org`).
- **Frontend:** Next.js on CloudFront/Amplify.
- **Auth:** Cognito user pool, per-org signup + provisioning via the onboarding wizard.
- **Sync:** `sync-worker` Lambda on EventBridge schedule; Shopify via `webhooks` app → SQS.
- **Secrets:** per-org keys in Secrets Manager (only ARNs in the DB).
- **Infra:** full AWS CDK (`infra/lib/*-stack.ts`).
- **Tenant isolation:** RLS + `org_id` on every tenant table (first-class, already built).

### Model 2 — Single-tenant Azalee instance (this design)

Runs the *same branch* for exactly one org (Azalee) on one cheap always-on box.

- **Compute:** `web` + `api` + `sync` + reverse-proxy as **Docker Compose on one Lightsail VM**.
  The Hono app is served as a long-running Node process via `@hono/node-server` (Hono is
  runtime-agnostic; only the entrypoint changes, not the routes).
- **DB:** **Lightsail Managed Postgres** (automated backups; not a bare container).
- **Frontend:** `next start` in a container behind the proxy.
- **Auth:** a **Cognito user pool** (standalone managed service — reuses all committed auth code).
- **Sync:** a **cron container** invoking the existing sync handlers on a schedule.
- **Secrets:** **AWS Secrets Manager**, seeded once with Azalee's existing tokens.
- **Infra:** a `docker-compose.yml` + a short bootstrap script (no CDK for compute).
- **Tenant isolation:** RLS stays **on**; Azalee is simply the single active org.

### 2.1 Side-by-side comparison

| Dimension | **Full SaaS (Model 1)** | **Single-tenant Azalee (Model 2)** |
|---|---|---|
| **Best for** | Many paying tenants, self-service signup | Getting Azalee live + testing features now |
| **Compute** | Lambda + API Gateway (autoscale, cold starts) | 1 always-on Node process (no cold starts) |
| **Database** | Aurora Serverless v2 (autoscale) | Lightsail Managed Postgres (fixed, backed up) |
| **Auth** | Cognito + full signup/provisioning wizard | Cognito, users pre-created by hand |
| **Integrations** | Self-service OAuth per tenant | Azalee's tokens seeded directly (skips OAuth) |
| **Blocked by pending Shopify/Meta apps?** | **Yes** — OAuth wizard needs them | **No** — seeded tokens sidestep it |
| **Tenant isolation** | RLS across N orgs (heavily exercised) | RLS on, but only 1 org uses it |
| **Time to stand up** | Days (CDK deploy, Cognito flows, webhooks, SQS) | **~1 day** (compose up + seed + backfill) |
| **Baseline cost (idle)** | **High** — Aurora min ACUs + NAT Gateway (~$32/mo alone) + more → ~$100–200+/mo | **Low** — ~$40–60/mo all-in |
| **Ops burden** | Managed services, but many moving parts to reason about | You patch one VM; everything else managed |
| **Scalability** | Horizontal, effectively unlimited | Vertical only (resize the VM) — fine for 1 brand |
| **Data durability** | Aurora multi-AZ | Lightsail Managed DB daily snapshots |
| **Deploy complexity** | `cdk deploy` across 7 stacks | `docker compose up -d` + Caddy auto-TLS |
| **Path forward** | — | **Grows into Model 1** — same branch, add tenants + swap compute when scale demands |

### 2.2 Pros / Cons / Drawbacks

**Full SaaS — Pros:** true multi-tenant scale; self-service onboarding; matches long-term product;
exercises RLS across real tenant boundaries; elastic cost under bursty load.
**Full SaaS — Cons / Drawbacks:** highest baseline cost even when idle (Aurora + NAT never sleep);
most moving parts (Lambda, API Gateway, SQS, EventBridge, CloudFront, CDK) to build, debug, and
monitor; **blocked today** because the OAuth connect flow needs the not-yet-approved partner apps;
Lambda cold starts add latency for an app used interactively; slowest to get Azalee live.

**Single-tenant Azalee — Pros:** live for Azalee in ~a day; cheap; no cold starts (snappy for daily
interactive use); reuses **100% of the committed onboarding-branch code** (auth, roles, RLS, routes);
**not blocked** by the partner-app approval; one box to reason about; and because it's the same
branch with RLS on, it is a genuine **stepping stone** to the full SaaS rather than throwaway work.
**Single-tenant Azalee — Cons / Drawbacks:** you own OS patching and container updates on the VM;
single instance = a **single point of failure** (mitigated by managed DB backups + VM snapshots,
not eliminated); vertical scaling only (a non-issue for one brand); still leans on **three managed
AWS bits** (Lightsail, Cognito, Secrets Manager) — not "pure" self-hosting; RLS is enabled but
barely exercised, so multi-tenant isolation still needs real testing before Model 1 goes live;
Shopify freshness starts as **polling** rather than webhooks (acceptable, upgradeable later).

**Decision:** Build **Model 2** now. It gets Azalee operational and unblocks feature testing
immediately, at low cost, with no wasted work — the same branch and RLS model carry forward into
Model 1 when there are enough tenants to justify the heavier stack.

---

## 3. Target architecture (Model 2, detailed)

```
                         Internet (HTTPS)
                              │
                    ┌─────────▼──────────┐   Lightsail instance (me-south-1, Ubuntu)
                    │   Caddy (reverse    │   Docker Compose
                    │   proxy + auto-TLS) │
                    └───┬───────────┬─────┘
              app.azalee│…          │/api/*
                    ┌───▼────┐  ┌───▼─────────────┐        ┌──────────────────┐
                    │  web   │  │  api (Hono via  │───────▶│ Cognito user pool│  (auth)
                    │ next   │  │ @hono/node-srv) │        └──────────────────┘
                    │ start  │  └───┬─────────────┘        ┌──────────────────┐
                    └────────┘      │                 ┌───▶│ AWS Secrets Mgr  │  (Azalee tokens)
                    ┌───────────────▼──┐              │    └──────────────────┘
                    │  sync (cron)     │──────────────┘    ┌──────────────────┐
                    │  bosta/meta/     │───────────────────▶│ Lightsail Managed│
                    │  shopify polls   │                    │ Postgres (RLS)   │
                    └──────────────────┘                    └──────────────────┘
                                                (Shopify / Bosta / Meta APIs called with seeded tokens)
```

### 3.1 Components (each with one clear job)

- **`caddy`** — terminates TLS (Let's Encrypt, automatic), routes `/api/*` → `api:3001` and
  everything else → `web:3000`, maps the domain. Single ingress; no manual cert management.
- **`web`** — the Next.js dashboard, built and run with `next start`. Talks to the API via a
  configured base URL. No app-logic changes.
- **`api`** — the existing Hono app. **Only change:** a new server entrypoint that calls
  `serve(app)` from `@hono/node-server` instead of exporting the Lambda `handler`. All routes,
  middleware, `requireRole`, Zod validation, and `orgContextMiddleware` are unchanged. Runs in
  **production auth mode** (`isDev=false`) so it uses the real Cognito verifier, not `devAuth`.
- **`sync`** — a lightweight cron process (node-cron or system cron in the container) that invokes
  the existing sync handlers on a schedule: Bosta poll, Meta poll, Shopify incremental poll, and
  the nightly metrics job. Reads per-org secrets from Secrets Manager exactly like the deployed
  `sync-worker` does.
- **`postgres`** — **not** a compose service. Lightsail **Managed Database** (Postgres 16),
  reached over the private network. Chosen over a container so Azalee's only copy of live data has
  automated daily backups and point-in-time-ish recovery.

### 3.2 Auth (named users + roles, with committed code)

- Create one **Cognito user pool** in `me-south-1` (via console/CLI, or by deploying just the
  branch's `auth-stack` — no other stack required).
- Point the API at it with env vars the branch already reads:
  `COGNITO_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID` → consumed by
  `createCognitoVerifier(...)` in `apps/api/src/index.ts`.
- Point the web SRP login page at the same pool.
- **Pre-create the handful of Azalee users** in the pool and set their app role
  (owner/operations/finance/viewer) — the role travels in the JWT claims that `requireRole` checks.
- No signup wizard needed for Azalee; the wizard remains for future self-service tenants.

### 3.3 Provisioning Azalee (the one-time seed)

1. Run all migrations against the managed DB (`0001`…`0005`, including `0004_rls_policies`).
2. Insert the **Azalee `org` row** (`status = active`, `shopify_domain` set).
3. Write Azalee's existing tokens into **Secrets Manager** (payloads shaped like
   `{"shop","accessToken","scope"}` for Shopify, etc.) and store the returned **ARNs** on the org
   row (`shopify_secret_arn`, `meta_secret_arn`, `bosta_secret_arn`, `meta_ad_account_id`). This
   marks the org **connected** and drops users straight into the dashboard — no OAuth round-trip.
4. Insert the Azalee **user rows** matching the Cognito users, with roles.
5. **Backfill data:** run `scripts/sync-all.mjs` against the managed DB using Azalee's tokens to
   populate orders / shipments / inventory / finance. This works today; no partner-app approval
   needed.

### 3.4 Data freshness (ongoing)

- **Bosta / Meta:** the `sync` cron polls on the existing `sync-worker` cadence.
- **Shopify:** starts as a **scheduled incremental poll** (reuse the script logic). Upgrading to
  real Shopify **webhooks → an API endpoint on the instance** is a documented future step, not
  required for day one.

### 3.5 Secrets & IAM

- The Lightsail instance gets an IAM user/role scoped to: read the Azalee secrets in Secrets
  Manager and (optionally) manage the Cognito pool. Least-privilege; no root keys on the box.
- No raw provider keys are committed anywhere — same discipline as the deployed model.

### 3.6 TLS, domain, backups

- Domain via Route 53 (or existing registrar) → Lightsail static IP; Caddy handles certs.
- **Backups:** Lightsail Managed DB automated snapshots **+** a periodic Lightsail **instance
  snapshot** so the whole box is restorable. A weekly `pg_dump` to S3 is an optional belt-and-braces.

---

## 4. Error handling & failure modes

- **Instance down (SPOF):** managed DB is separate, so data survives; restore the box from a
  Lightsail snapshot or re-`compose up`. Acceptable for a single-brand daily tool; documented risk.
- **Sync failure:** cron jobs log to the existing `sync-log` table and container logs; a failed run
  doesn't corrupt data (idempotent upserts on `(org_id, …)` conflict keys, as the scripts already do).
- **Token expiry (Meta long-lived tokens):** monitored via sync errors; refresh reseeds the secret.
- **Auth misconfig:** if Cognito env vars are wrong, the API rejects requests — fail closed, not open.
- **Cert/renewal:** Caddy auto-renews; failure surfaces in proxy logs.

---

## 5. Cost estimate (me-south-1, monthly USD, rough)

| Item | Est. |
|---|---|
| Lightsail instance (2 vCPU / 4 GB, headroom for Next build + all containers) | ~$24–44 |
| Lightsail Managed Postgres (1 GB, standard) | ~$15 |
| Cognito (< 50k MAU) | $0 |
| Secrets Manager (~3–4 secrets) | ~$2 |
| Route 53 hosted zone (if used) | ~$0.50 |
| **Total** | **~$40–60/mo** |

For contrast, the full SaaS baseline (Aurora min ACUs + a NAT Gateway that bills ~$32/mo by itself
+ the rest) starts around **$100–200/mo even idle**, before any traffic.

---

## 6. Testing / verification plan

1. **Auth:** log in as each role; confirm `requireRole` blocks/permits the right routes and the
   frontend `role-guard` hides the right screens.
2. **Tenant scoping:** confirm every read is scoped to Azalee's org with RLS **on** (prod path),
   not just the local RLS-skipped path.
3. **Data correctness:** spot-check orders, shipments, and P&L numbers against Shopify/Bosta/Meta
   after backfill.
4. **Sync:** force a cron run; verify new orders/shipments appear and `sync-log` records success.
5. **Restore drill:** take a DB snapshot, confirm restore works — before real daily reliance.

---

## 7. Out of scope (YAGNI for now)

- Self-service tenant signup / the OAuth connect wizard (kept in code for later; unused by Azalee).
- Shopify webhooks + SQS pipeline (polling is enough at one-brand scale; upgrade later).
- Autoscaling / multi-AZ / high availability (single instance is acceptable and documented).
- Migrating compute to Lambda/Aurora — that's the Model 1 transition, a separate future project.

---

## 8. Path from Model 2 → Model 1 (why this isn't throwaway)

Because Model 2 runs the same branch with RLS enabled and Azalee as a real `org` row:

1. Add more tenants (each an `org` + Secrets Manager entries + Cognito users), exercising RLS
   across real boundaries.
2. When interactive load or tenant count justifies it, deploy the CDK stacks and **cut compute over
   to Lambda + Aurora** — the routes, auth, schema, and RLS policies are already what production
   expects. The DB migrates; the code does not fork.
3. Turn on the self-service OAuth wizard once the official Shopify/Meta apps are approved.
