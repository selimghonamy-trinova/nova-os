# Onboarding & Tenant Provisioning — Design Spec

- **Date:** 2026-06-30
- **Branch:** `2026-06-30-onboarding`
- **Status:** Draft (awaiting user review)
- **Author:** Nova OS team

## 1. Overview

Nova OS is a multi-tenant SaaS for e-commerce store owners. Today it runs single-tenant with **mocked auth** and **no real tenant isolation enforcement**. This feature makes the product genuinely multi-tenant and self-serve:

A store owner can **sign up**, which creates their **organization** and **owner account** in one step. They then complete a **required-integrations wizard** — connect **Shopify** (OAuth), connect **Meta Ads** (OAuth), and enter their **Bosta API key** — after which their organization becomes active and they see *only their own* data.

This work also performs the **env → AWS Secrets Manager shift**: per-tenant third-party credentials move out of `.env`/committed code into Secrets Manager, fetched securely at runtime.

### Goals
- Self-serve signup that atomically creates org + owner; `org_id` present in the user's token from the **first login**.
- Real authentication via AWS Cognito, replacing the mock, **with JWT signature verification**.
- Required-integrations wizard: Shopify (OAuth), Meta (OAuth), Bosta (API key) — all three required to finish.
- Per-tenant secrets stored in AWS Secrets Manager; platform app credentials moved out of code/env.
- **Row-Level Security (RLS)** actually enforced so a tenant can only ever read their own rows.

### Non-goals (this spec)
- Building/registering the external Shopify Partner app and Meta developer app (owner will do this later; we design against placeholder client IDs/secrets — see §13).
- Team-member invites / multi-user-per-org management beyond the owner (existing `settings/users` already lists users; invite flow is future work).
- Billing/subscriptions.

### Out of scope now — fast-follow (agreed)
- **Initial historical backfill** of a newly connected store (productionizing `scripts/sync-all.mjs`). The connect flows and webhook registration land now; the one-time backfill trigger is a fast-follow. Until it ships, new orgs populate via ongoing webhooks/sync after connecting.
- Meta **System User** tokens (we use long-lived user tokens with scheduled refresh; system-user is future hardening).

## 2. Decisions (from brainstorming)
- **Signup model:** open self-serve.
- **Integrations:** all three required to finish onboarding.
- **External apps:** not built yet → design with placeholder/platform-secret client IDs; full OAuth end-to-end testing deferred until the owner registers the apps.
- **Org/identity linkage:** **signup creates the org + owner in one backend-orchestrated call.** No "logged-in-but-no-org" intermediate state.
- **Backfill:** fast-follow, not in the first implementation.

## 3. Current state & gaps (verified in code)
- `organizations` already has `shopifyDomain`, `shopifySecretArn`, `bostaSecretArn`, `metaSecretArn`, `metaAdAccountId`, `status` (enum `active|inactive`).
- `users` has `orgId`, `cognitoSub`, `email`, `role` — **no name fields**.
- **RLS is not implemented.** Tables have `org_id` FKs and prod middleware runs `SET LOCAL app.current_org`, but there are **no `ENABLE/FORCE ROW LEVEL SECURITY` statements or policies** in `packages/db/drizzle/*`. `setOrgContext` exists but nothing consumes the setting. → Isolation is currently *not enforced*.
- **JWT not verified.** `packages/auth/src/jwt.ts#extractClaims` base64-decodes the token without checking the Cognito signature → claims are forgeable.
- **Auth mocked.** `apps/api/src/middleware/dev-auth.ts` hardcodes an owner; `apps/web` `use-auth.ts` is mocked; `(auth)/login` and `(auth)/setup` pages are stubs. Cognito pool exists (`infra/lib/auth-stack.ts`) but `selfSignUpEnabled: false`.
- **Secrets read pattern exists** (`apps/api/src/routes/bosta-actions.ts` → `GetSecretValue` by `org.bostaSecretArn`). **No write path** (nothing creates secrets); api-stack grants only `GetSecretValue`.
- Committed secret to fix: `scripts/shopify-oauth.mjs` hardcodes Shopify `CLIENT_ID`/`CLIENT_SECRET`.

## 4. End-to-end flow

```
Signup page  ──POST /api/signup──▶  create org(status=onboarding)
 (name, company,                     + Cognito user (org_id/role set by backend)
  email, password)                   + users row
        │
        ▼
 Verify email (Cognito code) ──POST /api/signup/confirm──▶ ConfirmSignUp
        │
        ▼
 Login (Cognito SRP, client-side) ──▶ id_token already carries custom:org_id
        │
        ▼
 GET /api/me ── org.status=onboarding ──▶ redirect to /onboarding wizard
        │
        ├─ Step: Connect Shopify  (OAuth redirect round-trip)
        ├─ Step: Connect Meta     (OAuth redirect round-trip + pick ad account)
        ├─ Step: Bosta API key    (validated live, then stored)
        ▼
 Finish ──PATCH /api/onboarding/complete──▶ org.status=active
        │                                   (fast-follow: enqueue backfill)
        ▼
 /home — dashboard, every query RLS-scoped to org_id
```

The wizard is **resumable**: it reads connection state from `GET /api/me`, so a refresh or an OAuth redirect resumes at the correct step.

## 5. Data model changes
New migration in `packages/db/drizzle/` (+ schema updates in `packages/db/src/schema/`):
- `orgStatusEnum`: add value `"onboarding"`. New orgs start `onboarding`; `sync-worker` already only processes `status = "active"`, so onboarding orgs won't sync prematurely.
- `users`: add `firstName varchar(255) not null`, `lastName varchar(255) not null`.
- RLS objects (see §9).

`organizations.name` holds the **company name**. No new columns needed for secret ARNs (already present).

## 6. Authentication

### 6.1 Cognito changes (`infra/lib/auth-stack.ts`)
- `selfSignUpEnabled: true`, `autoVerify: { email: true }` (native email verification code).
- **App client write-attribute restriction:** the web client **must not** be allowed to write `custom:org_id` or `custom:role`. These are set **only** by the backend via admin APIs. This closes the org-id spoofing vector that open self-signup would otherwise allow.
- Keep existing groups (`owner|operations|finance|viewer`) and password policy.

### 6.2 Signup orchestration (`apps/api`, new `routes/signup.ts`) — unauthenticated
`POST /api/signup` `{ firstName, lastName, company, email, password }`:
1. Create `organization` (status `onboarding`) → get `orgId`.
2. Cognito **`SignUp`** (server-side, via web client; no secret) with `email`, `password`, `given_name`, `family_name`. (org_id/role are *not* settable here by design.) Cognito emails the verification code.
3. **`AdminUpdateUserAttributes`** set `custom:org_id = orgId`, `custom:role = owner`; **`AdminAddUserToGroup`** → `owner`.
4. Insert `users` row (`orgId`, `cognitoSub`, `email`, `firstName`, `lastName`, `role=owner`).
5. **Rollback on failure:** if SignUp fails (e.g. `UsernameExistsException` → 409) delete the org; if a later step fails, `AdminDeleteUser` + delete org. Org creation + Cognito user must end up all-or-nothing.

`POST /api/signup/confirm` `{ email, code }` → Cognito **`ConfirmSignUp`**. After this the user logs in client-side (SRP); the **id token carries `custom:org_id` from the first login**.

> Login itself is client-side Cognito SRP (Amplify Auth or `amazon-cognito-identity-js`); the backend never sees the password after SignUp.

### 6.3 JWT verification (`packages/auth`)
Replace `extractClaims` with real verification using **`aws-jwt-verify`** against the pool's JWKS: verify signature, `exp`, `token_use=id`, `aud = web client id`. Then read `custom:org_id`, `custom:role`, `sub`, `email`. `authMiddleware` uses this in production; `devAuthMiddleware` stays for local. Config via env: `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, region.

### 6.4 Session / app gating
- New `GET /api/me` → `{ user: {firstName,lastName,email,role}, org: {id,name,status}, integrations: {shopify:bool, meta:bool, bosta:bool} }`. Drives wizard resumability and dashboard gating.
- Frontend: if `org.status === "onboarding"` → route to `/onboarding`; once `active` → normal app. Replace mocked `use-auth.ts` with a real hook backed by Cognito + `/api/me`.

## 7. Secrets management (env → Secrets Manager)

### 7.1 Per-tenant secrets (created at connect time)
- Name: `nova-os/<orgId>/shopify` · `nova-os/<orgId>/meta` · `nova-os/<orgId>/bosta`.
- Payloads:
  - shopify → JSON `{ shop, accessToken, refreshToken?, scope }`
  - meta → JSON `{ accessToken, tokenType, expiresAt, adAccountId }`
  - bosta → raw key string (matches existing `new BostaClient(secret.SecretString)`).
- New write module (`apps/api/src/lib/secrets.ts`): `CreateSecret` (or `PutSecretValue` if exists) + `TagResource` (`org_id`, `provider`); returns ARN, persisted to the org row. Reads continue via the existing `GetSecretValue` pattern.

### 7.2 Platform secrets (move out of code/env)
- `nova-os/platform/shopify-app` `{ clientId, clientSecret }`
- `nova-os/platform/meta-app` `{ appId, appSecret }`
- `nova-os/platform/oauth-state-key` `{ key }` — HMAC key for signing OAuth `state`.
- Injected to Lambdas by infra (env carries the **ARN**; value fetched at runtime and cached). Removes the committed Shopify secret from `scripts/shopify-oauth.mjs` (script reads from env/Secrets going forward).

### 7.3 IAM (`infra/lib/api-stack.ts`)
- `secretsmanager:CreateSecret`, `PutSecretValue`, `TagResource`, `GetSecretValue` on `arn:…:secret:nova-os/*`.
- `cognito-idp:AdminUpdateUserAttributes`, `AdminAddUserToGroup`, `AdminDeleteUser`, `AdminGetUser` on the user pool ARN.

## 8. Integration connect flows

All connect endpoints are **authenticated** (the user already has `org_id`). OAuth **callbacks** arrive without our auth header, so they carry a **signed `state`** = `base64url(orgId.nonce).hmacSHA256(state-key)`; the callback verifies the HMAC and a short-lived nonce (CSRF/replay protection).

### 8.1 Shopify (OAuth — authorization code grant, offline token)
- `GET /api/integrations/shopify/install?shop=<domain>` → redirect to `https://{shop}/admin/oauth/authorize` with **read scopes** (`read_orders, read_products, read_customers, read_inventory, read_fulfillments, read_shipping, read_analytics`), redirect URI, and signed `state`. (Least privilege — the dashboard mutates only its own DB, not Shopify.)
- `GET /api/integrations/shopify/callback` → verify Shopify request HMAC + our `state` → exchange `code` for token at `/admin/oauth/access_token` → store secret (with refresh token if Shopify issues an **expiring offline token** — required for public apps from 2026/2027) → set `shopifyDomain` + `shopifySecretArn` → **register webhooks** (orders create/update/paid/fulfilled, refunds) pointing at the existing webhook endpoint.
- **Webhook→org mapping:** the existing webhook handler verifies HMAC with the app client secret (shared across shops, so a single `SHOPIFY_WEBHOOK_SECRET`/platform secret still works) and the consumer maps `shop` → org via `organizations.shopifyDomain`. Reject a `shop` already linked to another org (409).

### 8.2 Meta Ads (OAuth — Facebook Login)
- `GET /api/integrations/meta/connect` → FB authorize with `ads_read`, `read_insights`, `business_management` + signed `state`.
- `GET /api/integrations/meta/callback` → exchange code for a short-lived token → exchange for a **long-lived (~60-day) token** → store secret → return the user's **ad accounts** so they pick one → `POST /api/integrations/meta/ad-account { adAccountId }` saves `metaAdAccountId` + finalizes the secret.
- **Token refresh:** add a scheduled refresh in `sync-worker` (refresh long-lived tokens before expiry; surface failures in Settings). Advanced Access (App Review) needed for production since we read others' ad accounts — owner's responsibility (§13).

### 8.3 Bosta (manual API key)
- `POST /api/integrations/bosta { apiKey }` → validate live (lightweight authenticated Bosta call via `BostaClient`) → on success store secret + `bostaSecretArn`; on failure return inline validation error.

### 8.4 Finish
- `PATCH /api/onboarding/complete` → require all three connected (re-check ARNs) → set `org.status = active`. (Fast-follow: enqueue initial backfill here.)

## 9. Row-Level Security

New migration enabling real isolation on every org-scoped table (`orders`, `order_line_items`, `products`, `variants`, `cost_inputs`, `refunds_returns`, `shipments`, `ad_campaigns`, `ad_insights`, `daily_metrics`, `sync_log`, `expenses`, `employees`, `campaign_product_mappings`, `users`):

```sql
ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <t> FORCE ROW LEVEL SECURITY;   -- required, else the table owner bypasses policies
CREATE POLICY org_isolation ON <t>
  USING (org_id = current_setting('app.current_org', true)::uuid)
  WITH CHECK (org_id = current_setting('app.current_org', true)::uuid);
```
- `organizations`: policy `id = current_setting('app.current_org', true)::uuid`.
- `users`: policy on `org_id` as above.
- `current_setting(..., true)` (missing-ok) avoids errors when the setting is unset.

**Onboarding bootstrap problem:** org/user creation happens *before* a tenant context exists (the org doesn't exist yet). Because FORCE RLS constrains even the app role, we handle this with **command-specific policies** rather than a privileged bypass role:
- `organizations`: **INSERT policy `WITH CHECK (true)`** (creating a new org is allowed — no authenticated endpoint inserts orgs; only the unauthenticated signup path does, which we control), while **SELECT/UPDATE/DELETE** are restricted to `id = current_setting('app.current_org', true)::uuid`.
- Signup then, inside one transaction: `INSERT` the org → `SET LOCAL app.current_org = <new org id>` → `INSERT` the owner `users` row (now satisfies the users WITH CHECK).
- **OAuth callbacks** arrive without our auth header, so the callback handler sets `app.current_org` from the verified signed `state` (`setOrgContext(db, orgId)`) before its `UPDATE organizations …` — which the org UPDATE policy permits since it targets that same org.

This keeps a single DB connection/role, needs no `SECURITY DEFINER` function or `BYPASSRLS` attribute, and confines every write to policy-checked paths. (Refined from the initial `SECURITY DEFINER` idea during implementation planning — strictly simpler, same guarantees.)

> Local dev keeps RLS effectively bypassed (single dev org, `devAuthMiddleware`), matching today's behavior. RLS correctness is validated by an automated DB test (§11), not by local feel.

## 10. UI/UX

Built with the existing design system (shadcn `Card`/`Button`/`Input`/`Badge`, `cn()`), reusing the `integration-card` pattern from `settings/integrations`. Four-state (loading/error/empty/data) conventions preserved. Mobile-friendly.

### Screens
- **`(auth)/signup`** — fields: First name, Last name, Company name, Email, Password (+ confirm). Inline validation (Zod-mirrored). On submit → call `/api/signup` → move to verify step.
- **`(auth)/verify`** — 6-digit code entry → `/api/signup/confirm` → then sign in.
- **`(auth)/login`** — real Cognito SRP login (replaces stub). Error states for wrong password / unconfirmed user (offer resend).
- **`(onboarding)/` route group** with a **stepper layout**:
  1. **Connect Shopify** — "Connect" button → OAuth redirect; returns showing `Connected ✓` + shop domain.
  2. **Connect Meta** — "Connect" → OAuth; then an **ad-account picker**; `Connected ✓`.
  3. **Bosta** — API-key input + "Test & Save"; success/inline-error.
  4. **Review & Finish** — summary of all three; "Enter Nova OS" → `/api/onboarding/complete` → `/home`.
- Stepper shows progress + per-step connected state; **Continue** gated until each step is satisfied; resumable from `/api/me`.

### Wireframe (stepper)
```
┌─────────────────────────────────────────────┐
│  Welcome to Nova OS — let's connect your data │
│  ① Shopify   ② Meta Ads   ③ Bosta   ④ Finish │
├─────────────────────────────────────────────┤
│  [ Step content card ]                        │
│   e.g. "Connect your Shopify store"  [Connect]│
│   or   Connected ✓  wcky1m-jx.myshopify.com   │
├─────────────────────────────────────────────┤
│                       [ Back ]   [ Continue ] │
└─────────────────────────────────────────────┘
```

## 11. Testing
- **Unit (Vitest):** secrets write module (mocked SM), OAuth `state` sign/verify, JWT verifier (valid/expired/wrong-aud/bad-signature), Bosta key validation, signup rollback logic.
- **Integration:** `/api/signup` (mocked Cognito) incl. duplicate-email rollback; Shopify & Meta callbacks (mocked providers, real HMAC like the existing `shopify-handler.test.ts`); `/api/me`.
- **RLS DB test:** seed two orgs; with `app.current_org` = A, assert queries never return B's rows and writes for B are blocked.
- **Infra (Jest):** extend `infra/test/stacks.test.ts` for new IAM statements, `selfSignUpEnabled`, and write-attribute restriction.

## 12. Security considerations
- **No org-id spoofing:** web client cannot write `custom:org_id`/`custom:role`; only backend admin APIs set them.
- **JWT signatures verified** against Cognito JWKS (closes the current forgeable-claims hole).
- **OAuth CSRF/replay:** signed, short-lived `state`; Shopify request-HMAC verified; reject cross-org shop reuse.
- **Secrets:** never in code/DB rows (only ARNs); least-privilege IAM scoped to `nova-os/*`; remove committed Shopify secret and rotate it.
- **RLS FORCE** ensures even the app role is constrained; the signup bootstrap relies on command-specific policies (permissive `org_insert` + set-context-before-child-insert, per §9), not a privileged bypass role.
- **Least-privilege scopes:** Shopify read-only; Meta only `ads_read`/insights/business_management.

## 13. External prerequisites (owner-provided, before live OAuth)
- Register a **Shopify app** (Partner dashboard) → client ID/secret, redirect URL `…/api/integrations/shopify/callback`, scopes above → store in `nova-os/platform/shopify-app`.
- Register a **Meta app** with Facebook Login + Marketing API, request **Advanced Access** for `ads_read` (App Review), redirect URL `…/api/integrations/meta/callback` → store in `nova-os/platform/meta-app`.
- Until these exist, flows are wired against placeholders and unit/integration-tested with mocked providers; full end-to-end is blocked on app registration.

## 14. Implementation phasing (detailed in the plan)
1. **Data model + RLS** (migration: `onboarding` status, user names, enable/force RLS + policies + permissive `org_insert` bootstrap policy — see §9). ✅ Implemented in `docs/superpowers/plans/2026-07-01-onboarding-foundation.md`.
2. **Secrets module + platform secrets + IAM** (infra).
3. **Real Cognito auth**: pool changes, `aws-jwt-verify`, `authMiddleware`, `/api/me`, frontend auth hook + login/verify/signup pages.
4. **Signup API** (org+owner provisioning, rollback).
5. **Shopify OAuth** (+ webhook registration + webhook→org mapping).
6. **Meta OAuth** (+ ad-account picker + token-refresh in worker).
7. **Bosta key** connect + **Finish/complete**.
8. **Onboarding wizard UI** + dashboard gating.
9. **Tests** across the above.
10. **Fast-follow:** initial backfill trigger.

## 15. Open questions
- None blocking. (External app registration in §13 is a known prerequisite, not a blocker for building/testing with mocks.)
