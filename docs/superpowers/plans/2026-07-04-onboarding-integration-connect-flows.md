# Onboarding Integration Connect Flows — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an onboarding owner connect all three data sources — **Shopify** (OAuth, offline token + webhook registration), **Meta Ads** (OAuth, long-lived token + ad-account pick), **Bosta** (validated API key) — with each token stored in Secrets Manager and only an ARN on the org row, then **Finish** to flip the org from `onboarding` to `active`.

**Architecture:** Authenticated *initiator* endpoints (`/install`, `/connect`) redirect the browser to the provider carrying a signed, short-lived `state` (`base64url(orgId.nonce.iat).hmac`). The provider *callbacks* are unauthenticated (no header) — already whitelisted by Plan 3's `isPublicPath` — and re-establish tenant context from the verified `state` before any DB write. A `platform-config` accessor abstracts app credentials (dev → env, prod → `nova-os/platform/*` secrets). Provider HTTP specifics live in the existing integration packages (`@nova-os/shopify`, `@nova-os/meta-ads`) as new `oauth` modules; the API routes orchestrate verify → exchange → `putOrgSecret` → set-context → `UPDATE organizations`.

**Tech Stack:** Hono on Lambda, Drizzle over Postgres (Aurora + RLS), `@aws-sdk/client-secrets-manager` (via Plan 2's `secrets.ts`), Zod (`@nova-os/shared`), `node:crypto` (HMAC), Vitest, AWS CDK. ESM everywhere.

## Global Constraints

- **ESM `.js` import extensions** in all `.ts` source. Correct — never "fix" to extensionless.
- **TypeScript `strict: true`.**
- **Money is strings** (Postgres `numeric` ↔ JS string) — not central here, but holds repo-wide.
- **Tenant isolation is part of "done":** every write passes/scopes `org_id`. Callbacks are unauthenticated, so the handler calls `setOrgContext(tx, orgId)` (orgId from the verified `state`) inside a transaction **before** any `UPDATE organizations` (the org UPDATE RLS policy is `id = current_setting('app.current_org', true)::uuid`). Do **not** use `.returning()` on inserts/updates run without matching context (RETURNING re-applies the SELECT policy and throws under FORCE RLS — the Plan-3 C1 lesson).
- **Secrets never in code or DB rows — only ARNs.** Use Plan 2's `putOrgSecret(orgId, provider, value)` (returns ARN) and persist the ARN to the org row. Secret payloads (spec §7.1): shopify → JSON `{ shop, accessToken, scope }`; meta → JSON `{ accessToken, tokenType, expiresAt }` (the chosen ad-account id lives in the `organizations.meta_ad_account_id` column, which is what `MetaAdsClient(adAccountId, accessToken)` already consumes); bosta → the raw key string.
- **Least-privilege scopes:** Shopify read-only (`read_orders,read_products,read_customers,read_inventory,read_fulfillments,read_shipping,read_analytics`); Meta `ads_read,read_insights,business_management`.
- **OAuth CSRF/replay:** every authorize request carries a signed `state`; every callback verifies the HMAC **and** the `iat` freshness (≤ 10 min) before trusting `orgId`. Shopify additionally verifies its own request HMAC over the callback query.
- **Cross-tenant shop reuse is rejected:** a `shop` already linked to a *different* org → `409` (app-level check + a DB unique index backstop on `organizations.shopify_domain`).
- **Callbacks are already public:** `isPublicPath` (Plan 3) returns true for `/api/integrations/shopify/callback` and `/api/integrations/meta/callback`; the initiators (`/install`, `/connect`) and everything else stay authenticated. Do not add new public paths without updating `isPublicPath` **and** its test.
- **Test DB:** `nova_os_test` (`postgres://postgres:nova@localhost:5432/nova_os_test`), migrations applied through the newest. Never touch dev DB `nova_os`. External providers (Shopify/Meta) and AWS are **always mocked** — no live calls. Meta's public app is not yet registered; build + test against mocks (spec §13/§220).
- **`isDev`** is `!process.env.AWS_LAMBDA_FUNCTION_NAME` (the repo-wide convention in `index.ts`/`org-context.ts`).

## Executor Prerequisites (dev)

`.env.local` (gitignored, user-managed — do NOT commit or echo values) must define, for the dev connect flows / tests that read real config: `OAUTH_STATE_KEY` (any long random string), `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_REDIRECT_URL` (`http://localhost:3001/api/integrations/shopify/callback`), `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URL`, and `APP_BASE_URL` (`http://localhost:3001`, used to build the webhook callback address). Unit/integration tests set the env they need explicitly, so a missing value only blocks live use, not the suite.

---

## File Structure

| File | Responsibility |
|---|---|
| `apps/api/src/lib/oauth-state.ts` (new) | `signState`/`verifyState` — HMAC-signed, time-boxed CSRF `state`. |
| `apps/api/src/lib/platform-config.ts` (new) | App-credential accessor: dev→env, prod→`nova-os/platform/*` secrets (memoized). |
| `packages/db/src/schema/organizations.ts` (modify) + `packages/db/drizzle/0005_shopify_domain_unique.sql` (new) + `meta/_journal.json` (modify) | Unique index on `shopify_domain` (cross-tenant reuse backstop). |
| `packages/integrations/shopify/src/oauth.ts` (new) + `index.ts` (modify) | Shopify OAuth: authorize URL, callback-HMAC verify, code→token, webhook registration. |
| `apps/api/src/routes/integrations/shopify.ts` (new) | `/install` + `/callback`. |
| `packages/integrations/meta-ads/src/oauth.ts` (new) + `index.ts` (modify) | Meta OAuth: login URL, code→short-lived→long-lived token, list ad accounts. |
| `apps/api/src/routes/integrations/meta.ts` (new) | `/connect` + `/callback` + `/ad-accounts` + `/ad-account`. |
| `apps/api/src/routes/integrations/bosta.ts` (new) | `POST /` — validate key live + store. |
| `apps/api/src/routes/onboarding.ts` (new) | `PATCH /complete` — require all three, flip to `active`. |
| `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` (modify) | Mount the four route groups. |
| `packages/shared/src/schemas/integrations.ts` (new) + `packages/shared/src/schemas/index.ts` (modify) | Zod bodies for the ad-account + bosta posts. |
| `infra/lib/api-stack.ts` + `infra/test/stacks.test.ts` (modify) | Config env (`*_REDIRECT_URL`, `APP_BASE_URL`) on the API Lambda. |

Route mount points (all under the existing `/api/*` middleware chain; callbacks bypass auth via `isPublicPath`):
`/api/integrations/shopify` · `/api/integrations/meta` · `/api/integrations/bosta` · `/api/onboarding`.

---

### Task 1: OAuth `state` sign/verify helper

Signed, time-boxed CSRF token binding a callback to the org that initiated it.

**Files:**
- Create: `apps/api/src/lib/oauth-state.ts`
- Create: `apps/api/src/lib/__tests__/oauth-state.test.ts`

**Interfaces:**
- Produces:
  - `signState(orgId: string, key: string): string` — returns `${payloadB64url}.${sigB64url}` where payload is `{ orgId, nonce, iat }`.
  - `verifyState(state: string, key: string, maxAgeMs?: number): { orgId: string }` — default `maxAgeMs = 600_000` (10 min). Throws `Error` on malformed input, bad signature, or expiry.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/lib/__tests__/oauth-state.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { signState, verifyState } from "../oauth-state.js";

const KEY = "test-hmac-key-please-rotate";

describe("oauth-state", () => {
  it("round-trips the orgId", () => {
    const s = signState("org-123", KEY);
    expect(verifyState(s, KEY)).toEqual({ orgId: "org-123" });
  });

  it("rejects a tampered payload", () => {
    const s = signState("org-123", KEY);
    const [, sig] = s.split(".");
    const forged = Buffer.from(JSON.stringify({ orgId: "org-evil", nonce: "x", iat: Date.now() })).toString("base64url");
    expect(() => verifyState(`${forged}.${sig}`, KEY)).toThrow();
  });

  it("rejects a wrong key", () => {
    const s = signState("org-123", KEY);
    expect(() => verifyState(s, "wrong-key")).toThrow();
  });

  it("rejects an expired state", () => {
    const s = signState("org-123", KEY);
    expect(() => verifyState(s, KEY, -1)).toThrow(/expired/i);
  });

  it("rejects malformed input", () => {
    expect(() => verifyState("garbage", KEY)).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api test -- oauth-state`
Expected: FAIL — `Cannot find module '../oauth-state.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/api/src/lib/oauth-state.ts`:

```ts
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

interface StatePayload {
  orgId: string;
  nonce: string;
  iat: number;
}

function sign(payloadB64: string, key: string): string {
  return createHmac("sha256", key).update(payloadB64).digest("base64url");
}

/** Signed, time-boxed CSRF state binding a callback to the initiating org. */
export function signState(orgId: string, key: string): string {
  const payload: StatePayload = { orgId, nonce: randomBytes(16).toString("hex"), iat: Date.now() };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${payloadB64}.${sign(payloadB64, key)}`;
}

/** Verify signature + freshness; returns the trusted orgId or throws. */
export function verifyState(state: string, key: string, maxAgeMs = 600_000): { orgId: string } {
  const [payloadB64, sig] = state.split(".");
  if (!payloadB64 || !sig) throw new Error("malformed state");

  const expected = sign(payloadB64, key);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("invalid state signature");

  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
  } catch {
    throw new Error("malformed state payload");
  }
  if (Date.now() - payload.iat > maxAgeMs) throw new Error("state expired");
  return { orgId: payload.orgId };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api test -- oauth-state`
Expected: PASS (5 tests).

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/src/lib/oauth-state.ts apps/api/src/lib/__tests__/oauth-state.test.ts
git commit -m "feat(api): HMAC-signed, time-boxed OAuth state helper"
```

---

### Task 2: Platform-config accessor

App credentials + the state key. Dev reads `.env.local`; prod reads `nova-os/platform/*` via Plan 2's `getPlatformSecretJson` (memoized). Redirect URLs are non-secret config from env in both modes.

**Files:**
- Create: `apps/api/src/lib/platform-config.ts`
- Create: `apps/api/src/lib/__tests__/platform-config.test.ts`

**Interfaces:**
- Consumes: `getPlatformSecretJson<T>(name)` from `./secrets.js` (Plan 2).
- Produces:
  - `getOAuthStateKey(): Promise<string>`
  - `getShopifyAppConfig(): Promise<{ clientId: string; clientSecret: string; redirectUrl: string }>`
  - `getMetaAppConfig(): Promise<{ appId: string; appSecret: string; redirectUrl: string }>`

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/lib/__tests__/platform-config.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const getPlatformSecretJson = vi.fn();
vi.mock("../secrets.js", () => ({ getPlatformSecretJson }));

beforeEach(() => {
  vi.resetModules();
  getPlatformSecretJson.mockReset();
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
});

describe("platform-config (dev)", () => {
  it("reads shopify config + state key from env", async () => {
    process.env.OAUTH_STATE_KEY = "dev-key";
    process.env.SHOPIFY_CLIENT_ID = "cid";
    process.env.SHOPIFY_CLIENT_SECRET = "csec";
    process.env.SHOPIFY_REDIRECT_URL = "http://localhost:3001/api/integrations/shopify/callback";
    const { getOAuthStateKey, getShopifyAppConfig } = await import("../platform-config.js");
    expect(await getOAuthStateKey()).toBe("dev-key");
    expect(await getShopifyAppConfig()).toEqual({
      clientId: "cid",
      clientSecret: "csec",
      redirectUrl: "http://localhost:3001/api/integrations/shopify/callback",
    });
    expect(getPlatformSecretJson).not.toHaveBeenCalled();
  });
});

describe("platform-config (prod)", () => {
  it("reads shopify clientId/secret from Secrets Manager, redirect from env", async () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = "api";
    process.env.SHOPIFY_REDIRECT_URL = "https://api.nova/api/integrations/shopify/callback";
    getPlatformSecretJson.mockResolvedValueOnce({ clientId: "PCID", clientSecret: "PSEC" });
    const { getShopifyAppConfig } = await import("../platform-config.js");
    expect(await getShopifyAppConfig()).toEqual({
      clientId: "PCID",
      clientSecret: "PSEC",
      redirectUrl: "https://api.nova/api/integrations/shopify/callback",
    });
    expect(getPlatformSecretJson).toHaveBeenCalledWith("shopify-app");
  });

  it("memoizes the platform secret (one fetch across calls)", async () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = "api";
    process.env.SHOPIFY_REDIRECT_URL = "https://api.nova/cb";
    getPlatformSecretJson.mockResolvedValue({ clientId: "PCID", clientSecret: "PSEC" });
    const { getShopifyAppConfig } = await import("../platform-config.js");
    await getShopifyAppConfig();
    await getShopifyAppConfig();
    expect(getPlatformSecretJson).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api test -- platform-config`
Expected: FAIL — `Cannot find module '../platform-config.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/api/src/lib/platform-config.ts`:

```ts
import { getPlatformSecretJson } from "./secrets.js";

const isDev = () => !process.env.AWS_LAMBDA_FUNCTION_NAME;

// Memoize prod secret fetches (dev reads env each call — cheap).
let shopifyAppSecret: Promise<{ clientId: string; clientSecret: string }> | null = null;
let metaAppSecret: Promise<{ appId: string; appSecret: string }> | null = null;
let stateKeySecret: Promise<{ key: string }> | null = null;

export async function getOAuthStateKey(): Promise<string> {
  if (isDev()) return process.env.OAUTH_STATE_KEY!;
  stateKeySecret ??= getPlatformSecretJson<{ key: string }>("oauth-state-key");
  return (await stateKeySecret).key;
}

export async function getShopifyAppConfig(): Promise<{ clientId: string; clientSecret: string; redirectUrl: string }> {
  const redirectUrl = process.env.SHOPIFY_REDIRECT_URL!;
  if (isDev()) {
    return { clientId: process.env.SHOPIFY_CLIENT_ID!, clientSecret: process.env.SHOPIFY_CLIENT_SECRET!, redirectUrl };
  }
  shopifyAppSecret ??= getPlatformSecretJson<{ clientId: string; clientSecret: string }>("shopify-app");
  const { clientId, clientSecret } = await shopifyAppSecret;
  return { clientId, clientSecret, redirectUrl };
}

export async function getMetaAppConfig(): Promise<{ appId: string; appSecret: string; redirectUrl: string }> {
  const redirectUrl = process.env.META_REDIRECT_URL!;
  if (isDev()) {
    return { appId: process.env.META_APP_ID!, appSecret: process.env.META_APP_SECRET!, redirectUrl };
  }
  metaAppSecret ??= getPlatformSecretJson<{ appId: string; appSecret: string }>("meta-app");
  const { appId, appSecret } = await metaAppSecret;
  return { appId, appSecret, redirectUrl };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api test -- platform-config`
Expected: PASS (3 tests).

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/src/lib/platform-config.ts apps/api/src/lib/__tests__/platform-config.test.ts
git commit -m "feat(api): platform-config accessor (dev env / prod Secrets Manager)"
```

---

### Task 3: Unique index on `organizations.shopify_domain`

DB-level backstop against two orgs claiming the same store. Postgres unique indexes allow multiple NULLs, so onboarding orgs (null domain) are unaffected.

**Files:**
- Modify: `packages/db/src/schema/organizations.ts` (declare the unique index)
- Create: `packages/db/drizzle/0005_shopify_domain_unique.sql`
- Modify: `packages/db/drizzle/meta/_journal.json` (append entry idx 5)
- Create: `packages/db/src/__tests__/shopify-domain-unique.test.ts`

**Interfaces:**
- Produces: a `unique` index named `organizations_shopify_domain_unique` on `organizations(shopify_domain)`.

- [ ] **Step 1: Write the failing test**

Create `packages/db/src/__tests__/shopify-domain-unique.test.ts`. Follow the connection + skip-when-no-`DATABASE_URL` pattern already used by `packages/db/src/__tests__/rls.test.ts` (postgres client with `{ max: 1 }`, `afterAll` → `sql.end()`). This test only inserts as superuser and asserts the constraint:

```ts
import { describe, it, expect, afterAll } from "vitest";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
const d = url ? describe : describe.skip;

d("organizations.shopify_domain uniqueness", () => {
  const sql = postgres(url!, { max: 1 });
  const ids: string[] = [];

  afterAll(async () => {
    for (const id of ids) await sql`delete from organizations where id = ${id}`;
    await sql.end();
  });

  it("rejects a second org with the same shopify_domain", async () => {
    const dom = `dup-${Date.now()}.myshopify.com`;
    const [a] = await sql`insert into organizations (name, shopify_domain, status) values ('A', ${dom}, 'onboarding') returning id`;
    ids.push(a.id);
    await expect(
      sql`insert into organizations (name, shopify_domain, status) values ('B', ${dom}, 'onboarding') returning id`
    ).rejects.toThrow(/unique|duplicate/i);
  });

  it("allows many orgs with null shopify_domain", async () => {
    const [a] = await sql`insert into organizations (name, status) values ('N1', 'onboarding') returning id`;
    const [b] = await sql`insert into organizations (name, status) values ('N2', 'onboarding') returning id`;
    ids.push(a.id, b.id);
    expect(a.id).not.toBe(b.id);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test -- shopify-domain-unique`
Expected: FAIL — the second insert currently succeeds (no unique index yet), so the `rejects.toThrow` assertion fails.

- [ ] **Step 3: Write the migration**

Create `packages/db/drizzle/0005_shopify_domain_unique.sql`:

```sql
-- Enforce one Shopify store per org (cross-tenant reuse guard).
-- Postgres unique indexes treat NULLs as distinct, so onboarding orgs
-- (null shopify_domain) are unaffected. Re-runnable via IF NOT EXISTS.
CREATE UNIQUE INDEX IF NOT EXISTS "organizations_shopify_domain_unique"
  ON "organizations" ("shopify_domain");
```

Append to `packages/db/drizzle/meta/_journal.json` (add this object as the last element of the `entries` array, keeping valid JSON):

```json
    {
      "idx": 5,
      "version": "7",
      "when": 1783200000000,
      "tag": "0005_shopify_domain_unique",
      "breakpoints": true
    }
```

Declare it in `packages/db/src/schema/organizations.ts` so the schema reflects reality (import `uniqueIndex` from `drizzle-orm/pg-core`, add the third `pgTable` argument):

```ts
import { pgTable, uuid, varchar, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";

export const orgStatusEnum = pgEnum("org_status", ["active", "inactive", "onboarding"]);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    shopifyDomain: varchar("shopify_domain", { length: 255 }),
    shopifySecretArn: varchar("shopify_secret_arn", { length: 512 }),
    bostaSecretArn: varchar("bosta_secret_arn", { length: 512 }),
    metaSecretArn: varchar("meta_secret_arn", { length: 512 }),
    metaAdAccountId: varchar("meta_ad_account_id", { length: 255 }),
    status: orgStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    shopifyDomainUnique: uniqueIndex("organizations_shopify_domain_unique").on(t.shopifyDomain),
  })
);
```

Apply the migration to the test DB (drizzle-kit `migrate`, not `push` — `push` trips on a pre-existing enum in this repo):

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db exec drizzle-kit migrate`
Expected: applies `0005_shopify_domain_unique`.

- [ ] **Step 4: Run test to verify it passes**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test -- shopify-domain-unique`
Expected: PASS (2 tests).

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @nova-os/db typecheck`
Expected: clean.

```bash
git add packages/db/src/schema/organizations.ts packages/db/drizzle/0005_shopify_domain_unique.sql packages/db/drizzle/meta/_journal.json packages/db/src/__tests__/shopify-domain-unique.test.ts
git commit -m "feat(db): unique index on organizations.shopify_domain"
```

---

### Task 4: Shopify OAuth helpers (`@nova-os/shopify`)

Pure HTTP/crypto helpers for the authorization-code flow + webhook registration. No DB, no secrets — the route orchestrates those.

**Files:**
- Create: `packages/integrations/shopify/src/oauth.ts`
- Modify: `packages/integrations/shopify/src/index.ts` (export the new fns)
- Create: `packages/integrations/shopify/src/__tests__/oauth.test.ts`

**Interfaces:**
- Produces:
  - `buildInstallUrl(o: { shop: string; clientId: string; scopes: string[]; redirectUri: string; state: string }): string`
  - `verifyOAuthHmac(query: Record<string, string>, clientSecret: string): boolean` — Shopify callback query HMAC (sorted params, hex digest).
  - `exchangeCode(o: { shop: string; clientId: string; clientSecret: string; code: string }): Promise<{ accessToken: string; scope: string }>`
  - `registerWebhook(o: { shop: string; accessToken: string; topic: string; address: string; apiVersion?: string }): Promise<void>`

- [ ] **Step 1: Write the failing test**

Create `packages/integrations/shopify/src/__tests__/oauth.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "../oauth.js";

describe("buildInstallUrl", () => {
  it("builds the authorize URL with scopes, redirect, and state", () => {
    const url = buildInstallUrl({
      shop: "demo.myshopify.com",
      clientId: "cid",
      scopes: ["read_orders", "read_products"],
      redirectUri: "https://api.nova/cb",
      state: "st",
    });
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://demo.myshopify.com/admin/oauth/authorize");
    expect(u.searchParams.get("client_id")).toBe("cid");
    expect(u.searchParams.get("scope")).toBe("read_orders,read_products");
    expect(u.searchParams.get("redirect_uri")).toBe("https://api.nova/cb");
    expect(u.searchParams.get("state")).toBe("st");
  });
});

describe("verifyOAuthHmac", () => {
  const secret = "shh";
  function withHmac(params: Record<string, string>): Record<string, string> {
    const message = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
    const hmac = createHmac("sha256", secret).update(message).digest("hex");
    return { ...params, hmac };
  }
  it("accepts a correctly signed query", () => {
    expect(verifyOAuthHmac(withHmac({ code: "c", shop: "demo.myshopify.com", state: "st", timestamp: "1" }), secret)).toBe(true);
  });
  it("rejects a tampered query", () => {
    const q = withHmac({ code: "c", shop: "demo.myshopify.com", state: "st", timestamp: "1" });
    q.code = "tampered";
    expect(verifyOAuthHmac(q, secret)).toBe(false);
  });
});

describe("exchangeCode + registerWebhook", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("exchangeCode posts the code and returns token + scope", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "tok", scope: "read_orders" }) });
    const res = await exchangeCode({ shop: "demo.myshopify.com", clientId: "cid", clientSecret: "csec", code: "code123" });
    expect(res).toEqual({ accessToken: "tok", scope: "read_orders" });
    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe("https://demo.myshopify.com/admin/oauth/access_token");
    expect(JSON.parse(init.body)).toEqual({ client_id: "cid", client_secret: "csec", code: "code123" });
  });

  it("exchangeCode throws on a non-ok response", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: false, status: 401, text: async () => "bad" });
    await expect(exchangeCode({ shop: "demo.myshopify.com", clientId: "cid", clientSecret: "csec", code: "x" })).rejects.toThrow();
  });

  it("registerWebhook posts the topic + address", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ webhook: { id: 1 } }) });
    await registerWebhook({ shop: "demo.myshopify.com", accessToken: "tok", topic: "orders/create", address: "https://hooks.nova/shopify" });
    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe("https://demo.myshopify.com/admin/api/2024-10/webhooks.json");
    expect(init.headers["X-Shopify-Access-Token"]).toBe("tok");
    expect(JSON.parse(init.body)).toEqual({ webhook: { topic: "orders/create", address: "https://hooks.nova/shopify", format: "json" } });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/shopify test -- oauth`
Expected: FAIL — `Cannot find module '../oauth.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `packages/integrations/shopify/src/oauth.ts`:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_API_VERSION = "2024-10";

export function buildInstallUrl(o: {
  shop: string;
  clientId: string;
  scopes: string[];
  redirectUri: string;
  state: string;
}): string {
  const p = new URLSearchParams({
    client_id: o.clientId,
    scope: o.scopes.join(","),
    redirect_uri: o.redirectUri,
    state: o.state,
  });
  return `https://${o.shop}/admin/oauth/authorize?${p.toString()}`;
}

/** Verify Shopify's HMAC over the callback query (all params except `hmac`, sorted, `k=v&…`, hex). */
export function verifyOAuthHmac(query: Record<string, string>, clientSecret: string): boolean {
  const { hmac, ...rest } = query;
  if (!hmac) return false;
  const message = Object.keys(rest).sort().map((k) => `${k}=${rest[k]}`).join("&");
  const digest = createHmac("sha256", clientSecret).update(message).digest("hex");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmac);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function exchangeCode(o: {
  shop: string;
  clientId: string;
  clientSecret: string;
  code: string;
}): Promise<{ accessToken: string; scope: string }> {
  const res = await fetch(`https://${o.shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: o.clientId, client_secret: o.clientSecret, code: o.code }),
  });
  if (!res.ok) throw new Error(`Shopify token exchange ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { access_token: string; scope: string };
  return { accessToken: data.access_token, scope: data.scope };
}

export async function registerWebhook(o: {
  shop: string;
  accessToken: string;
  topic: string;
  address: string;
  apiVersion?: string;
}): Promise<void> {
  const version = o.apiVersion ?? DEFAULT_API_VERSION;
  const res = await fetch(`https://${o.shop}/admin/api/${version}/webhooks.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": o.accessToken },
    body: JSON.stringify({ webhook: { topic: o.topic, address: o.address, format: "json" } }),
  });
  if (!res.ok) throw new Error(`Shopify webhook register ${res.status}: ${await res.text()}`);
}
```

Add to `packages/integrations/shopify/src/index.ts`:

```ts
export { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "./oauth.js";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/shopify test -- oauth`
Expected: PASS (6 tests).

- [ ] **Step 5: Build (apps resolve from dist) + typecheck + commit**

Run: `pnpm --filter @nova-os/shopify build && pnpm --filter @nova-os/shopify typecheck`
Expected: clean.

```bash
git add packages/integrations/shopify/src/oauth.ts packages/integrations/shopify/src/index.ts packages/integrations/shopify/src/__tests__/oauth.test.ts
git commit -m "feat(shopify): OAuth authorize/verify/exchange + webhook registration"
```

---

### Task 5: Shopify connect routes

`/install` (authenticated) redirects to Shopify; `/callback` (public via `isPublicPath`) verifies both HMAC and our `state`, exchanges the code, stores the offline token, links the shop to the org (rejecting cross-tenant reuse), and registers webhooks.

**Files:**
- Create: `apps/api/src/routes/integrations/shopify.ts`
- Modify: `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` (mount at `/api/integrations/shopify`)
- Create: `apps/api/src/routes/__tests__/integrations-shopify.test.ts`

**Interfaces:**
- Consumes: `signState`/`verifyState` (`../../lib/oauth-state.js`); `getShopifyAppConfig`/`getOAuthStateKey` (`../../lib/platform-config.js`); `buildInstallUrl`/`verifyOAuthHmac`/`exchangeCode`/`registerWebhook` (`@nova-os/shopify`); `putOrgSecret` (`../../lib/secrets.js`); `organizations`/`setOrgContext` (`@nova-os/db`); `requireRole`/`HonoEnv` (`@nova-os/auth`).
- Produces: `GET /api/integrations/shopify/install?shop=<domain>` → `302` to Shopify; `GET /api/integrations/shopify/callback` → on success `302` to `${APP_BASE_URL}/onboarding?shopify=connected`, `401` on bad HMAC/state, `409` on cross-tenant shop reuse.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/routes/__tests__/integrations-shopify.test.ts`. Mocks `platform-config`, the `@nova-os/shopify` OAuth fns, and `secrets`; uses the real `nova_os_test` DB (mirror `me.test.ts`/`signup.test.ts` wiring). The callback app mounts the route behind a middleware that sets the base `db` (public paths get no claims). `signState`/`verifyState` stay real (pure).

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const cfg = {
  getShopifyAppConfig: vi.fn(async () => ({ clientId: "cid", clientSecret: "csec", redirectUrl: "https://api.nova/cb" })),
  getOAuthStateKey: vi.fn(async () => "state-key"),
};
vi.mock("../../lib/platform-config.js", () => cfg);

const putOrgSecret = vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/shopify");
vi.mock("../../lib/secrets.js", () => ({ putOrgSecret }));

const shopify = {
  exchangeCode: vi.fn(async () => ({ accessToken: "tok", scope: "read_orders" })),
  registerWebhook: vi.fn(async () => {}),
  verifyOAuthHmac: vi.fn(() => true),
  buildInstallUrl: vi.fn(() => "https://demo.myshopify.com/admin/oauth/authorize?x=1"),
};
vi.mock("@nova-os/shopify", () => shopify);

import { signState } from "../../lib/oauth-state.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "ShopifyTest Co", status: "onboarding" });
  orgIds.push(id);
  return id;
}

async function makeApp() {
  const { default: routes } = await import("../integrations/shopify.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); await next(); });
  app.route("/api/integrations/shopify", routes);
  return app;
}

beforeEach(() => { shopify.verifyOAuthHmac.mockReturnValue(true); putOrgSecret.mockClear(); shopify.registerWebhook.mockClear(); process.env.APP_BASE_URL = "https://app.nova"; });
afterEach(async () => {
  for (const id of orgIds.splice(0)) {
    await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); });
  }
});

describe("GET /api/integrations/shopify/callback", () => {
  it("stores the token, links the shop, registers webhooks, redirects", async () => {
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?shopify=connected");
    expect(putOrgSecret).toHaveBeenCalledWith(orgId, "shopify", JSON.stringify({ shop: "demo.myshopify.com", accessToken: "tok", scope: "read_orders" }));
    expect(shopify.registerWebhook).toHaveBeenCalled();
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.shopifyDomain).toBe("demo.myshopify.com");
    expect(org.shopifySecretArn).toContain("nova-os/");
  });

  it("401s on bad Shopify HMAC", async () => {
    shopify.verifyOAuthHmac.mockReturnValue(false);
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=bad&timestamp=1`);
    expect(res.status).toBe(401);
  });

  it("409s when the shop is already linked to another org", async () => {
    const otherId = crypto.randomUUID();
    await db.insert(organizations).values({ id: otherId, name: "Other Co", shopifyDomain: "taken.myshopify.com", status: "active" });
    orgIds.push(otherId);
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=taken.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(409);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-shopify`
Expected: FAIL — `Cannot find module '../integrations/shopify.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/api/src/routes/integrations/shopify.ts`:

```ts
import { Hono } from "hono";
import { and, eq, ne } from "drizzle-orm";
import { organizations, setOrgContext, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "@nova-os/shopify";
import { signState, verifyState } from "../../lib/oauth-state.js";
import { getShopifyAppConfig, getOAuthStateKey } from "../../lib/platform-config.js";
import { putOrgSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const SCOPES = ["read_orders", "read_products", "read_customers", "read_inventory", "read_fulfillments", "read_shipping", "read_analytics"];
const WEBHOOK_TOPICS = ["orders/create", "orders/updated", "orders/paid", "orders/fulfilled", "refunds/create"];
const SHOP_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;

const app = new Hono<Env>();

// Authenticated: start the OAuth round-trip.
app.get("/install", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const shop = c.req.query("shop") ?? "";
  if (!SHOP_RE.test(shop)) {
    return c.json({ error: "invalid_shop", message: "Expected a *.myshopify.com domain", correlationId: crypto.randomUUID() }, 400);
  }
  const { clientId, redirectUrl } = await getShopifyAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  return c.redirect(buildInstallUrl({ shop, clientId, scopes: SCOPES, redirectUri: redirectUrl, state }));
});

// Public (isPublicPath): provider callback. Auth is the signed state + Shopify HMAC.
app.get("/callback", async (c) => {
  const db = c.get("db");
  const q = c.req.query();
  const { clientId, clientSecret } = await getShopifyAppConfig();

  if (!verifyOAuthHmac(q, clientSecret)) {
    return c.json({ error: "invalid_hmac", correlationId: crypto.randomUUID() }, 401);
  }
  let orgId: string;
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.json({ error: "invalid_state", correlationId: crypto.randomUUID() }, 401);
  }
  const shop = q.shop;
  if (!SHOP_RE.test(shop)) return c.json({ error: "invalid_shop", correlationId: crypto.randomUUID() }, 400);

  // Reject a shop already linked to a different org (app-level 409; DB unique index is the backstop).
  const conflict = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(and(eq(organizations.shopifyDomain, shop), ne(organizations.id, orgId)))
    .limit(1);
  if (conflict.length > 0) {
    return c.json({ error: "conflict", message: "This store is already connected to another account", correlationId: crypto.randomUUID() }, 409);
  }

  const { accessToken, scope } = await exchangeCode({ shop, clientId, clientSecret, code: q.code });
  const arn = await putOrgSecret(orgId, "shopify", JSON.stringify({ shop, accessToken, scope }));

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.update(organizations).set({ shopifyDomain: shop, shopifySecretArn: arn }).where(eq(organizations.id, orgId));
  });

  const address = `${process.env.APP_BASE_URL}/api/webhooks/shopify`;
  for (const topic of WEBHOOK_TOPICS) {
    await registerWebhook({ shop, accessToken, topic, address });
  }

  return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=connected`);
});

export default app;
```

- [ ] **Step 4: Mount the route**

In `apps/api/src/routes/index.ts` add:

```ts
export { default as shopifyIntegrationRoutes } from "./integrations/shopify.js";
```

In `apps/api/src/index.ts` add to the barrel import and mount (near the other `app.route` calls):

```ts
app.route("/api/integrations/shopify", shopifyIntegrationRoutes);
```

- [ ] **Step 5: Run test to verify it passes**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-shopify`
Expected: PASS (3 tests).

- [ ] **Step 6: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/src/routes/integrations/shopify.ts apps/api/src/routes/index.ts apps/api/src/index.ts apps/api/src/routes/__tests__/integrations-shopify.test.ts
git commit -m "feat(api): Shopify connect — install + callback (token, shop link, webhooks)"
```

---

### Task 6: Meta OAuth helpers (`@nova-os/meta-ads`)

Facebook Login flow: authorize URL, code → short-lived token → long-lived token, and list the user's ad accounts.

**Files:**
- Create: `packages/integrations/meta-ads/src/oauth.ts`
- Modify: `packages/integrations/meta-ads/src/index.ts` (export)
- Create: `packages/integrations/meta-ads/src/__tests__/oauth.test.ts`

**Interfaces:**
- Produces:
  - `buildLoginUrl(o: { appId: string; scopes: string[]; redirectUri: string; state: string }): string`
  - `exchangeCodeForToken(o: { appId: string; appSecret: string; redirectUri: string; code: string }): Promise<{ accessToken: string; expiresIn: number }>`
  - `exchangeForLongLived(o: { appId: string; appSecret: string; shortLivedToken: string }): Promise<{ accessToken: string; expiresIn: number }>`
  - `listAdAccounts(accessToken: string): Promise<{ id: string; name: string }[]>`

- [ ] **Step 1: Write the failing test**

Create `packages/integrations/meta-ads/src/__tests__/oauth.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildLoginUrl, exchangeCodeForToken, exchangeForLongLived, listAdAccounts } from "../oauth.js";

describe("buildLoginUrl", () => {
  it("builds the FB dialog URL", () => {
    const u = new URL(buildLoginUrl({ appId: "app", scopes: ["ads_read", "read_insights"], redirectUri: "https://api.nova/cb", state: "st" }));
    expect(u.origin + u.pathname).toBe("https://www.facebook.com/v21.0/dialog/oauth");
    expect(u.searchParams.get("client_id")).toBe("app");
    expect(u.searchParams.get("scope")).toBe("ads_read,read_insights");
    expect(u.searchParams.get("redirect_uri")).toBe("https://api.nova/cb");
    expect(u.searchParams.get("state")).toBe("st");
  });
});

describe("token exchanges + ad accounts", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("exchangeCodeForToken returns token + expiry", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "short", expires_in: 3600 }) });
    const res = await exchangeCodeForToken({ appId: "app", appSecret: "sec", redirectUri: "https://api.nova/cb", code: "c" });
    expect(res).toEqual({ accessToken: "short", expiresIn: 3600 });
    const [url] = (fetch as any).mock.calls[0];
    expect(String(url)).toContain("https://graph.facebook.com/v21.0/oauth/access_token");
    expect(String(url)).toContain("code=c");
  });

  it("exchangeForLongLived uses fb_exchange_token grant", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "long", expires_in: 5184000 }) });
    const res = await exchangeForLongLived({ appId: "app", appSecret: "sec", shortLivedToken: "short" });
    expect(res).toEqual({ accessToken: "long", expiresIn: 5184000 });
    expect(String((fetch as any).mock.calls[0][0])).toContain("grant_type=fb_exchange_token");
  });

  it("listAdAccounts maps account_id + name", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ data: [{ account_id: "111", name: "Brand A" }, { account_id: "222", name: "Brand B" }] }) });
    const res = await listAdAccounts("long");
    expect(res).toEqual([{ id: "111", name: "Brand A" }, { id: "222", name: "Brand B" }]);
  });

  it("throws on a non-ok response", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: false, status: 400, text: async () => "bad" });
    await expect(listAdAccounts("x")).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/meta-ads test -- oauth`
Expected: FAIL — `Cannot find module '../oauth.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `packages/integrations/meta-ads/src/oauth.ts`:

```ts
const GRAPH = "https://graph.facebook.com/v21.0";
const DIALOG = "https://www.facebook.com/v21.0/dialog/oauth";

export function buildLoginUrl(o: { appId: string; scopes: string[]; redirectUri: string; state: string }): string {
  const p = new URLSearchParams({
    client_id: o.appId,
    redirect_uri: o.redirectUri,
    scope: o.scopes.join(","),
    state: o.state,
    response_type: "code",
  });
  return `${DIALOG}?${p.toString()}`;
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Meta API ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function exchangeCodeForToken(o: { appId: string; appSecret: string; redirectUri: string; code: string }): Promise<{ accessToken: string; expiresIn: number }> {
  const p = new URLSearchParams({ client_id: o.appId, client_secret: o.appSecret, redirect_uri: o.redirectUri, code: o.code });
  const data = await getJson(`${GRAPH}/oauth/access_token?${p.toString()}`);
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 0 };
}

export async function exchangeForLongLived(o: { appId: string; appSecret: string; shortLivedToken: string }): Promise<{ accessToken: string; expiresIn: number }> {
  const p = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: o.appId, client_secret: o.appSecret, fb_exchange_token: o.shortLivedToken });
  const data = await getJson(`${GRAPH}/oauth/access_token?${p.toString()}`);
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 0 };
}

export async function listAdAccounts(accessToken: string): Promise<{ id: string; name: string }[]> {
  const p = new URLSearchParams({ fields: "account_id,name", access_token: accessToken });
  const data = await getJson(`${GRAPH}/me/adaccounts?${p.toString()}`);
  return (data.data as { account_id: string; name: string }[]).map((a) => ({ id: a.account_id, name: a.name }));
}
```

Add to `packages/integrations/meta-ads/src/index.ts`:

```ts
export { buildLoginUrl, exchangeCodeForToken, exchangeForLongLived, listAdAccounts } from "./oauth.js";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/meta-ads test -- oauth`
Expected: PASS (5 tests).

- [ ] **Step 5: Build + typecheck + commit**

Run: `pnpm --filter @nova-os/meta-ads build && pnpm --filter @nova-os/meta-ads typecheck`
Expected: clean.

```bash
git add packages/integrations/meta-ads/src/oauth.ts packages/integrations/meta-ads/src/index.ts packages/integrations/meta-ads/src/__tests__/oauth.test.ts
git commit -m "feat(meta-ads): OAuth login + token exchange + ad-account listing"
```

---

### Task 7: Meta connect routes

`/connect` (auth) → FB login; `/callback` (public) → exchange → long-lived → store token; `/ad-accounts` (auth) → list accounts from the stored token; `/ad-account` (auth) → save the chosen account.

**Files:**
- Create: `packages/shared/src/schemas/integrations.ts`
- Modify: `packages/shared/src/schemas/index.ts` (export `adAccountSchema` + `bostaKeySchema`)
- Create: `apps/api/src/routes/integrations/meta.ts`
- Modify: `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` (mount at `/api/integrations/meta`)
- Create: `apps/api/src/routes/__tests__/integrations-meta.test.ts`

**Interfaces:**
- Consumes: `signState`/`verifyState`; `getMetaAppConfig`/`getOAuthStateKey`; `buildLoginUrl`/`exchangeCodeForToken`/`exchangeForLongLived`/`listAdAccounts` (`@nova-os/meta-ads`); `putOrgSecret`, `getSecret` (`../../lib/secrets.js`); `organizations`/`setOrgContext`; `adAccountSchema` (`@nova-os/shared`).
- Produces: `GET /connect` → 302; `GET /callback` → 302 to `${APP_BASE_URL}/onboarding?meta=connected`; `GET /ad-accounts` → `{ accounts: {id,name}[] }`; `POST /ad-account { adAccountId }` → `{ ok: true }`.

- [ ] **Step 1: Write the shared schema**

Create `packages/shared/src/schemas/integrations.ts`:

```ts
import { z } from "zod";

export const adAccountSchema = z.object({ adAccountId: z.string().trim().min(1).max(255) });
export const bostaKeySchema = z.object({ apiKey: z.string().trim().min(1).max(1024) });
```

Add to `packages/shared/src/schemas/index.ts` (named-export style, matching the file):

```ts
export { adAccountSchema, bostaKeySchema } from "./integrations.js";
```

Run: `pnpm --filter @nova-os/shared build`
Expected: refreshes `dist/` so `apps/api` resolves the new schemas.

- [ ] **Step 2: Write the failing test**

Create `apps/api/src/routes/__tests__/integrations-meta.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const cfg = {
  getMetaAppConfig: vi.fn(async () => ({ appId: "app", appSecret: "sec", redirectUrl: "https://api.nova/cb" })),
  getOAuthStateKey: vi.fn(async () => "state-key"),
};
vi.mock("../../lib/platform-config.js", () => cfg);

const secrets = {
  putOrgSecret: vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/meta"),
  getSecret: vi.fn(async () => JSON.stringify({ accessToken: "long", tokenType: "bearer", expiresAt: 0 })),
};
vi.mock("../../lib/secrets.js", () => secrets);

const meta = {
  buildLoginUrl: vi.fn(() => "https://www.facebook.com/v21.0/dialog/oauth?x=1"),
  exchangeCodeForToken: vi.fn(async () => ({ accessToken: "short", expiresIn: 3600 })),
  exchangeForLongLived: vi.fn(async () => ({ accessToken: "long", expiresIn: 5184000 })),
  listAdAccounts: vi.fn(async () => [{ id: "111", name: "Brand A" }]),
};
vi.mock("@nova-os/meta-ads", () => meta);

import { signState } from "../../lib/oauth-state.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];
const OWNER = { sub: "s", orgId: "", role: "owner" as const, email: "o@x.com" };

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "MetaTest Co", status: "onboarding", metaSecretArn: "arn:existing" });
  orgIds.push(id);
  return id;
}

async function makeApp(orgId: string, isCallback = false) {
  const { default: routes } = await import("../integrations/meta.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    if (!isCallback) c.set("claims", { ...OWNER, orgId });
    await next();
  });
  app.route("/api/integrations/meta", routes);
  return app;
}

beforeEach(() => { for (const f of [...Object.values(cfg), ...Object.values(meta), ...Object.values(secrets)]) (f as any).mockClear?.(); process.env.APP_BASE_URL = "https://app.nova"; });
afterEach(async () => {
  for (const id of orgIds.splice(0)) {
    await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); });
  }
});

describe("Meta connect", () => {
  it("callback exchanges, stores the long-lived token, redirects", async () => {
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp(orgId, true);
    const res = await app.request(`/api/integrations/meta/callback?code=c&state=${encodeURIComponent(state)}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?meta=connected");
    expect(meta.exchangeForLongLived).toHaveBeenCalled();
    expect(secrets.putOrgSecret).toHaveBeenCalledWith(orgId, "meta", expect.stringContaining("long"));
  });

  it("ad-accounts returns the list from the stored token", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/meta/ad-accounts");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accounts: [{ id: "111", name: "Brand A" }] });
  });

  it("ad-account saves the chosen account id", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/meta/ad-account", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ adAccountId: "111" }),
    });
    expect(res.status).toBe(200);
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.metaAdAccountId).toBe("111");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-meta`
Expected: FAIL — `Cannot find module '../integrations/meta.js'`.

- [ ] **Step 4: Write the route**

Create `apps/api/src/routes/integrations/meta.ts`:

```ts
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, setOrgContext, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { buildLoginUrl, exchangeCodeForToken, exchangeForLongLived, listAdAccounts } from "@nova-os/meta-ads";
import { adAccountSchema } from "@nova-os/shared";
import { signState, verifyState } from "../../lib/oauth-state.js";
import { getMetaAppConfig, getOAuthStateKey } from "../../lib/platform-config.js";
import { putOrgSecret, getSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const SCOPES = ["ads_read", "read_insights", "business_management"];

const app = new Hono<Env>();

app.get("/connect", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const { appId, redirectUrl } = await getMetaAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  return c.redirect(buildLoginUrl({ appId, scopes: SCOPES, redirectUri: redirectUrl, state }));
});

// Public (isPublicPath).
app.get("/callback", async (c) => {
  const db = c.get("db");
  const q = c.req.query();
  let orgId: string;
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.json({ error: "invalid_state", correlationId: crypto.randomUUID() }, 401);
  }
  const { appId, appSecret, redirectUrl } = await getMetaAppConfig();
  const short = await exchangeCodeForToken({ appId, appSecret, redirectUri: redirectUrl, code: q.code });
  const long = await exchangeForLongLived({ appId, appSecret, shortLivedToken: short.accessToken });
  const expiresAt = Date.now() + long.expiresIn * 1000;
  const arn = await putOrgSecret(orgId, "meta", JSON.stringify({ accessToken: long.accessToken, tokenType: "bearer", expiresAt }));

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.update(organizations).set({ metaSecretArn: arn }).where(eq(organizations.id, orgId));
  });

  return c.redirect(`${process.env.APP_BASE_URL}/onboarding?meta=connected`);
});

app.get("/ad-accounts", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org?.metaSecretArn) return c.json({ error: "not_connected", message: "Connect Meta first", correlationId: crypto.randomUUID() }, 400);
  const { accessToken } = JSON.parse(await getSecret(org.metaSecretArn)) as { accessToken: string };
  return c.json({ accounts: await listAdAccounts(accessToken) });
});

app.post("/ad-account", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { adAccountId } = adAccountSchema.parse(await c.req.json());
  await db.update(organizations).set({ metaAdAccountId: adAccountId }).where(eq(organizations.id, claims.orgId));
  return c.json({ ok: true });
});

export default app;
```

- [ ] **Step 5: Mount the route**

In `apps/api/src/routes/index.ts`:

```ts
export { default as metaIntegrationRoutes } from "./integrations/meta.js";
```

In `apps/api/src/index.ts`:

```ts
app.route("/api/integrations/meta", metaIntegrationRoutes);
```

- [ ] **Step 6: Run test to verify it passes**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-meta`
Expected: PASS (3 tests).

- [ ] **Step 7: Typecheck + commit**

Run: `pnpm --filter @nova-os/shared typecheck && pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add packages/shared/src/schemas/integrations.ts packages/shared/src/schemas/index.ts apps/api/src/routes/integrations/meta.ts apps/api/src/routes/index.ts apps/api/src/index.ts apps/api/src/routes/__tests__/integrations-meta.test.ts
git commit -m "feat(api): Meta connect — OAuth callback, ad-account list + select"
```

---

### Task 8: Bosta connect + onboarding Finish

Bosta: validate the key with a live authenticated call before storing. Finish: require all three integrations, then flip `status` to `active`.

**Files:**
- Create: `apps/api/src/routes/integrations/bosta.ts`
- Create: `apps/api/src/routes/onboarding.ts`
- Modify: `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` (mount `/api/integrations/bosta` + `/api/onboarding`)
- Create: `apps/api/src/routes/__tests__/integrations-bosta.test.ts`
- Create: `apps/api/src/routes/__tests__/onboarding-complete.test.ts`

**Interfaces:**
- Consumes: `bostaKeySchema` (`@nova-os/shared`, from Task 7); `BostaClient` (`@nova-os/bosta`); `putOrgSecret`; `organizations`/`setOrgContext`; `requireRole`.
- Produces: `POST /api/integrations/bosta { apiKey }` → `{ ok: true }` or `400 invalid_key`; `PATCH /api/onboarding/complete` → `{ status: "active" }` or `400 incomplete`.

- [ ] **Step 1: Write the failing tests**

Create `apps/api/src/routes/__tests__/integrations-bosta.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const getAnalytics = vi.fn();
vi.mock("@nova-os/bosta", () => ({ BostaClient: vi.fn().mockImplementation(() => ({ getAnalytics })) }));

const putOrgSecret = vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/bosta");
vi.mock("../../lib/secrets.js", () => ({ putOrgSecret }));

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];
const OWNER = { sub: "s", orgId: "", role: "owner" as const, email: "o@x.com" };

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "BostaTest Co", status: "onboarding" });
  orgIds.push(id);
  return id;
}
async function makeApp(orgId: string) {
  const { default: routes } = await import("../integrations/bosta.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); c.set("claims", { ...OWNER, orgId }); await next(); });
  app.route("/api/integrations/bosta", routes);
  return app;
}
beforeEach(() => { getAnalytics.mockReset(); putOrgSecret.mockClear(); });
afterEach(async () => { for (const id of orgIds.splice(0)) await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); }); });

describe("POST /api/integrations/bosta", () => {
  it("validates the key then stores it", async () => {
    getAnalytics.mockResolvedValueOnce({ total: 0 });
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/bosta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey: "good-key" }) });
    expect(res.status).toBe(200);
    expect(putOrgSecret).toHaveBeenCalledWith(orgId, "bosta", "good-key");
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.bostaSecretArn).toContain("nova-os/");
  });

  it("returns 400 when the key is invalid (live call throws)", async () => {
    getAnalytics.mockRejectedValueOnce(new Error("Bosta API 401"));
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/bosta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey: "bad" }) });
    expect(res.status).toBe(400);
    expect(putOrgSecret).not.toHaveBeenCalled();
  });
});
```

Create `apps/api/src/routes/__tests__/onboarding-complete.test.ts`:

```ts
import { describe, it, expect, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];
const OWNER = { sub: "s", orgId: "", role: "owner" as const, email: "o@x.com" };

async function seedOrg(fields: Partial<typeof organizations.$inferInsert>): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "FinishTest Co", status: "onboarding", ...fields });
  orgIds.push(id);
  return id;
}
async function makeApp(orgId: string) {
  const { default: routes } = await import("../onboarding.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); c.set("claims", { ...OWNER, orgId }); await next(); });
  app.route("/api/onboarding", routes);
  return app;
}
afterEach(async () => { for (const id of orgIds.splice(0)) await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); }); });

describe("PATCH /api/onboarding/complete", () => {
  it("flips to active when all three are connected", async () => {
    const orgId = await seedOrg({ shopifySecretArn: "a", metaSecretArn: "b", bostaSecretArn: "c", metaAdAccountId: "111" });
    const app = await makeApp(orgId);
    const res = await app.request("/api/onboarding/complete", { method: "PATCH" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "active" });
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.status).toBe("active");
  });

  it("400s when an integration is missing", async () => {
    const orgId = await seedOrg({ shopifySecretArn: "a", bostaSecretArn: "c" }); // meta missing
    const app = await makeApp(orgId);
    const res = await app.request("/api/onboarding/complete", { method: "PATCH" });
    expect(res.status).toBe(400);
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.status).toBe("onboarding");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-bosta onboarding-complete`
Expected: FAIL — modules `../integrations/bosta.js` and `../onboarding.js` not found.

- [ ] **Step 3: Write the Bosta route**

Create `apps/api/src/routes/integrations/bosta.ts`:

```ts
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { BostaClient } from "@nova-os/bosta";
import { bostaKeySchema } from "@nova-os/shared";
import { putOrgSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.post("/", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { apiKey } = bostaKeySchema.parse(await c.req.json());

  // Validate the key with a lightweight authenticated call before storing anything.
  try {
    await new BostaClient(apiKey).getAnalytics();
  } catch {
    return c.json({ error: "invalid_key", message: "Bosta rejected this API key", correlationId: crypto.randomUUID() }, 400);
  }

  const arn = await putOrgSecret(claims.orgId, "bosta", apiKey);
  await db.update(organizations).set({ bostaSecretArn: arn }).where(eq(organizations.id, claims.orgId));
  return c.json({ ok: true });
});

export default app;
```

- [ ] **Step 4: Write the onboarding Finish route**

Create `apps/api/src/routes/onboarding.ts`:

```ts
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.patch("/complete", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org) return c.json({ error: "not_found", correlationId: crypto.randomUUID() }, 404);

  if (!org.shopifySecretArn || !org.metaSecretArn || !org.bostaSecretArn) {
    return c.json({ error: "incomplete", message: "Connect Shopify, Meta, and Bosta before finishing", correlationId: crypto.randomUUID() }, 400);
  }

  await db.update(organizations).set({ status: "active" }).where(eq(organizations.id, claims.orgId));
  return c.json({ status: "active" });
});

export default app;
```

- [ ] **Step 5: Mount both routes**

In `apps/api/src/routes/index.ts`:

```ts
export { default as bostaIntegrationRoutes } from "./integrations/bosta.js";
export { default as onboardingRoutes } from "./onboarding.js";
```

In `apps/api/src/index.ts`:

```ts
app.route("/api/integrations/bosta", bostaIntegrationRoutes);
app.route("/api/onboarding", onboardingRoutes);
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- integrations-bosta onboarding-complete`
Expected: PASS (4 tests).

- [ ] **Step 7: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/src/routes/integrations/bosta.ts apps/api/src/routes/onboarding.ts apps/api/src/routes/index.ts apps/api/src/index.ts apps/api/src/routes/__tests__/integrations-bosta.test.ts apps/api/src/routes/__tests__/onboarding-complete.test.ts
git commit -m "feat(api): Bosta key connect (live-validated) + onboarding complete"
```

---

### Task 9: Infra — connect-flow config env on the API Lambda

The connect routes read non-secret config from env: the two provider redirect URLs and `APP_BASE_URL` (used to build the webhook callback address + the post-connect redirects). Add them to the API Lambda's environment. (App credentials themselves live in `nova-os/platform/*` secrets — reads already covered by Plan 2's `GetSecretValue` on `nova-os/*`; creating those secret *values* is a deploy step, noted below.)

**Files:**
- Modify: `infra/lib/api-stack.ts` (add env vars to the Lambda)
- Modify: `infra/test/stacks.test.ts` (assert them)

**Interfaces:**
- Consumes: existing `props`/context — read the file to see how existing env like `COGNITO_*` is set.
- Produces: `SHOPIFY_REDIRECT_URL`, `META_REDIRECT_URL`, `APP_BASE_URL` on the API Lambda environment.

- [ ] **Step 1: Add the failing assertion**

Read `infra/lib/api-stack.ts` first to see how the Lambda `environment` map is built and where values come from (context/props vs literals). Then add to `infra/test/stacks.test.ts`, gated on `hasApiDist` like the existing ApiStack tests:

```ts
(hasApiDist ? it : it.skip)("ApiStack sets the connect-flow config env on the API Lambda", () => {
  const t = apiTemplate();
  t.hasResourceProperties("AWS::Lambda::Function", {
    Environment: {
      Variables: Match.objectLike({
        SHOPIFY_REDIRECT_URL: Match.anyValue(),
        META_REDIRECT_URL: Match.anyValue(),
        APP_BASE_URL: Match.anyValue(),
      }),
    },
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api build && pnpm --filter infra test`
Expected: the new test FAILS (env vars absent); existing tests pass.

- [ ] **Step 3: Add the env vars**

In `infra/lib/api-stack.ts`, extend the API Lambda's `environment` map with the three keys, sourcing values the same way the stack sources other config. Match the existing pattern in the file — do not hardcode a real domain if the stack uses context/props for URLs:

```ts
// within the api Lambda's environment: { ... }
SHOPIFY_REDIRECT_URL: `${appBaseUrl}/api/integrations/shopify/callback`,
META_REDIRECT_URL: `${appBaseUrl}/api/integrations/meta/callback`,
APP_BASE_URL: appBaseUrl,
```

where `appBaseUrl` is read from stack context/props (add a context lookup like the stack already uses for env-specific values; if none exists, `this.node.tryGetContext("appBaseUrl") ?? "https://app.example.com"` is acceptable, since real values are set at deploy).

- [ ] **Step 4: Run tests + synth**

Run: `pnpm --filter infra test && pnpm --filter infra run synth`
Expected: all infra tests PASS (with `apps/api/dist` present); synth succeeds.

- [ ] **Step 5: Commit**

```bash
git add infra/lib/api-stack.ts infra/test/stacks.test.ts
git commit -m "feat(infra): connect-flow config env (redirect URLs + APP_BASE_URL)"
```

---

## Self-Review

**1. Spec coverage (§8 connect flows, §7 secrets, §5 shopify_domain, §12 security):**
- §8.1 Shopify install + callback (verify HMAC + state, exchange, store, link, webhooks, cross-org 409): **Tasks 4, 5** (+ Task 3 unique-index backstop). ✅
- §8.2 Meta connect + callback + long-lived token + ad-account pick: **Tasks 6, 7**. ✅ (ad-account listing via a dedicated authenticated `/ad-accounts` read of the stored token — cleaner than threading accounts through the browser redirect; the chosen id is stored in `organizations.meta_ad_account_id`, matching `MetaAdsClient`'s existing constructor. Deliberate deviation from spec §116's "adAccountId inside the meta secret".)
- §8.3 Bosta live-validated key connect: **Task 8**. ✅
- §8.4 Finish (require all three → `active`): **Task 8**. ✅
- §7.1 per-tenant secret payloads + ARN persisted: **Tasks 5, 7, 8** via `putOrgSecret`. ✅
- §7.2 platform secrets (dev env / prod Secrets Manager): **Task 2**. ✅
- §12 CSRF/replay signed state + Shopify HMAC + cross-org reuse reject + least-privilege scopes: **Tasks 1, 5**. ✅
- **Deferred (noted, not in this plan):** Meta long-lived-token scheduled refresh in `sync-worker` (spec §142) — a worker change, tracked as a fast-follow. Webhook→org mapping in the *consumer* (spec §137) — the webhook handler already verifies with the shared app secret and maps `shop`→org downstream; this plan registers the webhooks and enforces one-shop-per-org at connect time. Frontend wizard — Plan 5.
- **Deploy prerequisite (not code):** create the three `nova-os/platform/*` secrets (`shopify-app`, `meta-app`, `oauth-state-key`) in Secrets Manager for prod; set `APP_BASE_URL`/redirect context at deploy.

**2. Placeholder scan:** No TBD/TODO; every code step has full code; test bodies are concrete. The infra Task 9 `appBaseUrl` default is explicitly deploy-set, not a stub in the plan sense. ✅

**3. Type consistency:** `signState(orgId,key)`/`verifyState(state,key,maxAgeMs)` used identically in Tasks 5, 7. `getShopifyAppConfig`/`getMetaAppConfig`/`getOAuthStateKey` return shapes (Task 2) match the destructures in Tasks 5, 7. `exchangeCode`→`{accessToken,scope}`, `buildInstallUrl`/`verifyOAuthHmac`/`registerWebhook` (Task 4) match Task 5 call sites. `exchangeCodeForToken`/`exchangeForLongLived`→`{accessToken,expiresIn}`, `listAdAccounts`→`{id,name}[]` (Task 6) match Task 7. `putOrgSecret(orgId,provider,value)` and `getSecret(id)` (Plan 2) used consistently. Secret payload JSON shapes match the Global Constraints. `adAccountSchema`/`bostaKeySchema` created in Task 7, consumed in Tasks 7, 8. ✅

---

## Execution Handoff

**Prerequisites for the executor:**
- Docker Postgres `nova-pg` up; `nova_os_test` migrated (`0000–0004`, and `0005` applied in Task 3).
- `.env.local` values per "Executor Prerequisites" for any live use (tests set their own env).
- `apps/api/dist` built before Task 9's infra test (`pnpm --filter @nova-os/api build`), else that test skips (CI-safe gate from Plan 2).
- Build workspace packages after Tasks 3/4/6/7 touch `@nova-os/db|shopify|meta-ads|shared` so `apps/api` resolves them from `dist/` (the recurring stale-dist gotcha).
- No live provider/AWS calls — everything is mocked.

**Plan complete and saved to `docs/superpowers/plans/2026-07-04-onboarding-integration-connect-flows.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
