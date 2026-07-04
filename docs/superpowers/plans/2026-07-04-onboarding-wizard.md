# Onboarding Wizard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/onboarding` wizard a `status:"onboarding"` org uses to connect Shopify, Meta, and Bosta, then flip itself to `active` and enter the dashboard.

**Architecture:** Four small backend edits (make the two OAuth-initiate endpoints return `{ authorizeUrl }` JSON so the wizard can drive a header-less top-level navigation; add a resumable `GET /api/onboarding/status`; make the OAuth callbacks redirect back to `/onboarding?<provider>=error&reason=…` on failure) plus a status-driven single-page checklist frontend (`use-onboarding` hook, three provider cards, the page) that reads `/api/onboarding/status`, survives the full-page OAuth redirects, and calls `PATCH /api/onboarding/complete` to finish.

**Tech Stack:** Hono/Lambda + Drizzle (apps/api); Next.js 15 App Router + React 19 + TanStack Query + shadcn/ui + sonner (apps/web); vitest + @testing-library/react (harness from Plan 5); Jest (infra, untouched here).

## Global Constraints

- **Spec:** `docs/superpowers/specs/2026-07-04-onboarding-wizard-design.md` is the source of truth.
- **Branch:** `2026-06-30-onboarding` (do NOT start on main).
- **Money is strings; imports use `.js`** even from `.ts` (ESM) — don't "fix" them. Frontend uses the `@/…` alias with **no** `.js` suffix.
- **Multi-tenancy:** every new read is RLS-scoped via `c.get("db")`; new endpoints keep `requireRole(...)`. The web client never sets `custom:org_id`/`custom:role`.
- **`/api/me` and Plan 5's `useAuth` contract are frozen** — this plan does not touch them.
- **Frontend Next-15 rule:** any page using `useSearchParams()` MUST wrap the consuming component in `<Suspense>` (the build fails otherwise — established in Plan 5 for `login`/`verify`).
- **shadcn `Select` (Radix) is not unit-tested for open/select interaction** — jsdom lacks the pointer-capture APIs Radix needs. Test the surrounding wiring (disabled state, mutate call, rendered labels), not the Radix popover open.
- **Backend test DB:** `apps/api` route tests connect as the postgres superuser and construct a bare Hono app that sets `c.set("db", …)` and `c.set("claims", …)` in middleware (see existing `__tests__/*.test.ts`). Clean up seeded orgs in `afterEach` via `setOrgContext` + delete.
- **`canComplete` mirrors `PATCH /complete`'s guard exactly:** `shopifySecretArn && metaSecretArn && metaAdAccountId && bostaSecretArn`.

---

## File Structure

**Backend (`apps/api`):**
- Modify `src/routes/integrations/shopify.ts` — `/install` returns JSON (T1); callback redirects on error (T4).
- Modify `src/routes/integrations/meta.ts` — `/connect` returns JSON (T2); callback redirects on error (T4).
- Modify `src/routes/onboarding.ts` — add `GET /status` (T3).
- Modify tests `src/routes/__tests__/integrations-shopify.test.ts`, `integrations-meta.test.ts` (T1/T2/T4); create `src/routes/__tests__/onboarding-status.test.ts` (T3).

**Frontend (`apps/web`):**
- Create `src/lib/hooks/use-onboarding.ts` + delete `src/lib/hooks/use-integrations.ts` (T5).
- Create `src/components/onboarding/{shopify-card,bosta-card}.tsx` (T6) and `meta-card.tsx` (T7).
- Replace `src/app/(auth)/onboarding/page.tsx` (T8).
- Delete `src/app/(auth)/setup/page.tsx` (T9).
- Co-located `*.test.tsx` for the hook, each card, and the page.

---

## Task 1: Shopify `/install` returns `{ authorizeUrl }`

**Files:**
- Modify: `apps/api/src/routes/integrations/shopify.ts` (the `/install` handler)
- Test: `apps/api/src/routes/__tests__/integrations-shopify.test.ts`

**Interfaces:**
- Produces: `GET /api/integrations/shopify/install?shop=<*.myshopify.com>` → `200 { authorizeUrl: string }` (was `302`); still `400 { error:"invalid_shop" }` on a bad domain. Consumed by `startShopify` (T5).

- [ ] **Step 1: Update the test harness to allow authenticated (`claims`) requests, then add the failing test.**

In `integrations-shopify.test.ts`, change `makeApp` to optionally set `claims`, and add a describe block. The existing callback tests call `makeApp()` (no arg → no claims) and keep working.

```ts
async function makeApp(claimsOrgId?: string) {
  const { default: routes } = await import("../integrations/shopify.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    if (claimsOrgId) c.set("claims", { sub: "s", orgId: claimsOrgId, role: "owner" as const, email: "o@x.com" });
    await next();
  });
  app.route("/api/integrations/shopify", routes);
  return app;
}
```

```ts
describe("GET /api/integrations/shopify/install", () => {
  it("returns the authorize URL as JSON (not a redirect)", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/shopify/install?shop=demo.myshopify.com");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authorizeUrl: "https://demo.myshopify.com/admin/oauth/authorize?x=1" });
  });

  it("400s on a non-myshopify domain", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/shopify/install?shop=evil.com");
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run it — the JSON test fails (still a 302).**

Run: `pnpm --filter @nova-os/api test -- integrations-shopify`
Expected: the "returns the authorize URL as JSON" test FAILS (`res.status` is `302`, `res.json()` throws/!=).

- [ ] **Step 3: Change `/install` to return JSON.** Replace the handler's final line.

```ts
app.get("/install", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const shop = c.req.query("shop") ?? "";
  if (!SHOP_RE.test(shop)) {
    return c.json({ error: "invalid_shop", message: "Expected a *.myshopify.com domain", correlationId: crypto.randomUUID() }, 400);
  }
  const { clientId, redirectUrl } = await getShopifyAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  const authorizeUrl = buildInstallUrl({ shop, clientId, scopes: SCOPES, redirectUri: redirectUrl, state });
  return c.json({ authorizeUrl });
});
```

- [ ] **Step 4: Run tests — green.**

Run: `pnpm --filter @nova-os/api test -- integrations-shopify`
Expected: PASS (both new tests + the unchanged callback tests).

- [ ] **Step 5: Commit.**

```bash
git add apps/api/src/routes/integrations/shopify.ts apps/api/src/routes/__tests__/integrations-shopify.test.ts
git commit -m "feat(api): shopify /install returns { authorizeUrl } for header-less nav"
```

---

## Task 2: Meta `/connect` returns `{ authorizeUrl }`

**Files:**
- Modify: `apps/api/src/routes/integrations/meta.ts` (the `/connect` handler)
- Test: `apps/api/src/routes/__tests__/integrations-meta.test.ts`

**Interfaces:**
- Produces: `GET /api/integrations/meta/connect` → `200 { authorizeUrl: string }` (was `302`). Consumed by `startMeta` (T5). The meta test's `makeApp(orgId)` already sets `claims` when `!isCallback`.

- [ ] **Step 1: Add the failing test** to `integrations-meta.test.ts`, inside `describe("Meta connect", …)`.

```ts
it("connect returns the authorize URL as JSON (not a redirect)", async () => {
  const orgId = await seedOrg();
  const app = await makeApp(orgId);
  const res = await app.request("/api/integrations/meta/connect");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth?x=1" });
});
```

- [ ] **Step 2: Run it — fails (302).**

Run: `pnpm --filter @nova-os/api test -- integrations-meta`
Expected: the new test FAILS (`res.status` is `302`).

- [ ] **Step 3: Change `/connect` to return JSON.**

```ts
app.get("/connect", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const { appId, redirectUrl } = await getMetaAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  const authorizeUrl = buildLoginUrl({ appId, scopes: SCOPES, redirectUri: redirectUrl, state });
  return c.json({ authorizeUrl });
});
```

- [ ] **Step 4: Run tests — green.**

Run: `pnpm --filter @nova-os/api test -- integrations-meta`
Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/api/src/routes/integrations/meta.ts apps/api/src/routes/__tests__/integrations-meta.test.ts
git commit -m "feat(api): meta /connect returns { authorizeUrl } for header-less nav"
```

---

## Task 3: `GET /api/onboarding/status`

**Files:**
- Modify: `apps/api/src/routes/onboarding.ts` (add the `/status` route above the existing `/complete`)
- Create: `apps/api/src/routes/__tests__/onboarding-status.test.ts`

**Interfaces:**
- Produces: `GET /api/onboarding/status` (`requireRole("settings","r")`) →
  `{ shopify:{connected:boolean, shopDomain:string|null}, meta:{connected:boolean, adAccountSelected:boolean, adAccountId:string|null}, bosta:{connected:boolean}, canComplete:boolean }`.
  Consumed by `useOnboardingStatus` (T5). The `organizations` columns read are `shopifySecretArn`, `shopifyDomain`, `metaSecretArn`, `metaAdAccountId`, `bostaSecretArn` (all already exist).

- [ ] **Step 1: Write the failing test** `onboarding-status.test.ts` (harness copied from `onboarding-complete.test.ts`).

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
  await db.insert(organizations).values({ id, name: "StatusTest Co", status: "onboarding", ...fields });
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

describe("GET /api/onboarding/status", () => {
  it("reports nothing connected for a fresh org", async () => {
    const orgId = await seedOrg({});
    const app = await makeApp(orgId);
    const res = await app.request("/api/onboarding/status");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      shopify: { connected: false, shopDomain: null },
      meta: { connected: false, adAccountSelected: false, adAccountId: null },
      bosta: { connected: false },
      canComplete: false,
    });
  });

  it("reports meta connected but ad-account not selected", async () => {
    const orgId = await seedOrg({ metaSecretArn: "b" });
    const app = await makeApp(orgId);
    const body = await (await app.request("/api/onboarding/status")).json();
    expect(body.meta).toEqual({ connected: true, adAccountSelected: false, adAccountId: null });
    expect(body.canComplete).toBe(false);
  });

  it("canComplete is true only when all four are present", async () => {
    const orgId = await seedOrg({ shopifySecretArn: "a", shopifyDomain: "demo.myshopify.com", metaSecretArn: "b", metaAdAccountId: "111", bostaSecretArn: "c" });
    const app = await makeApp(orgId);
    expect(await (await app.request("/api/onboarding/status")).json()).toEqual({
      shopify: { connected: true, shopDomain: "demo.myshopify.com" },
      meta: { connected: true, adAccountSelected: true, adAccountId: "111" },
      bosta: { connected: true },
      canComplete: true,
    });
  });
});
```

- [ ] **Step 2: Run it — fails (route not found → 404).**

Run: `pnpm --filter @nova-os/api test -- onboarding-status`
Expected: FAIL (`res.status` is `404`).

- [ ] **Step 3: Add the `/status` handler** to `onboarding.ts`, above the `/complete` handler (the file already imports `Hono`, `eq`, `organizations`, `requireRole`).

```ts
app.get("/status", requireRole("settings", "r"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org) return c.json({ error: "not_found", correlationId: crypto.randomUUID() }, 404);

  const shopifyConnected = !!org.shopifySecretArn;
  const metaConnected = !!org.metaSecretArn;
  const adAccountSelected = !!org.metaAdAccountId;
  const bostaConnected = !!org.bostaSecretArn;

  return c.json({
    shopify: { connected: shopifyConnected, shopDomain: org.shopifyDomain ?? null },
    meta: { connected: metaConnected, adAccountSelected, adAccountId: org.metaAdAccountId ?? null },
    bosta: { connected: bostaConnected },
    canComplete: shopifyConnected && metaConnected && adAccountSelected && bostaConnected,
  });
});
```

- [ ] **Step 4: Run tests — green.**

Run: `pnpm --filter @nova-os/api test -- onboarding-status`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit.**

```bash
git add apps/api/src/routes/onboarding.ts apps/api/src/routes/__tests__/onboarding-status.test.ts
git commit -m "feat(api): GET /api/onboarding/status for the resumable wizard"
```

---

## Task 4: OAuth callbacks redirect to `/onboarding?<provider>=error&reason=<code>` on failure

**Files:**
- Modify: `apps/api/src/routes/integrations/shopify.ts` (callback error branches)
- Modify: `apps/api/src/routes/integrations/meta.ts` (callback error branch)
- Test: `apps/api/src/routes/__tests__/integrations-shopify.test.ts`, `integrations-meta.test.ts`

**Interfaces:**
- Changes: the public callbacks now `302 → ${APP_BASE_URL}/onboarding?<provider>=error&reason=<code>` on failure instead of a JSON error. Success redirects (`?<provider>=connected`) unchanged. Consumed by the page's query-param handler (T8).

- [ ] **Step 1: Update the two existing shopify failure tests + add the invalid_shop case.** In `integrations-shopify.test.ts`, replace the "401s on bad Shopify HMAC" and "409s when the shop is already linked" tests with redirect assertions, and add an invalid_shop test.

```ts
it("redirects with reason=invalid on a bad Shopify HMAC", async () => {
  shopify.verifyOAuthHmac.mockReturnValue(false);
  const orgId = await seedOrg();
  const state = signState(orgId, "state-key");
  const app = await makeApp();
  const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=bad&timestamp=1`);
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=invalid");
});

it("redirects with reason=invalid_shop on a bad shop domain", async () => {
  const orgId = await seedOrg();
  const state = signState(orgId, "state-key");
  const app = await makeApp();
  const res = await app.request(`/api/integrations/shopify/callback?shop=evil.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=invalid_shop");
});

it("redirects with reason=conflict when the shop is already linked to another org, before any exchange/secret write", async () => {
  const otherId = crypto.randomUUID();
  await db.insert(organizations).values({ id: otherId, name: "Other Co", shopifyDomain: "taken.myshopify.com", status: "active" });
  orgIds.push(otherId);
  const orgId = await seedOrg();
  const state = signState(orgId, "state-key");
  const app = await makeApp();
  const res = await app.request(`/api/integrations/shopify/callback?shop=taken.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=conflict");
  expect(shopify.exchangeCode).not.toHaveBeenCalled();
  expect(putOrgSecret).not.toHaveBeenCalled();
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  expect(org.shopifyDomain).toBeNull();
});
```

- [ ] **Step 2: Add the meta invalid_state test** to `integrations-meta.test.ts`, inside `describe("Meta connect", …)`.

```ts
it("callback redirects with reason=invalid on an invalid state", async () => {
  const app = await makeApp("unused", true);
  const res = await app.request("/api/integrations/meta/callback?code=c&state=bad");
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toContain("/onboarding?meta=error&reason=invalid");
});
```

- [ ] **Step 3: Run them — the failure-path tests fail (still JSON 401/409).**

Run: `pnpm --filter @nova-os/api test -- integrations-shopify integrations-meta`
Expected: the updated shopify failure tests + the meta invalid_state test FAIL (status is `401`/`409`, not `302`).

- [ ] **Step 4: Change the shopify callback error branches.** In `shopify.ts` callback, replace each error `c.json(...)` with a redirect. The success redirect at the end is unchanged.

```ts
  if (!verifyOAuthHmac(q, clientSecret)) {
    return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=error&reason=invalid`);
  }
  let orgId: string;
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=error&reason=invalid`);
  }
  const shop = q.shop;
  if (!SHOP_RE.test(shop)) return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=error&reason=invalid_shop`);
```

And the conflict branch inside the reserve-first `catch`:

```ts
    if (cause instanceof postgres.PostgresError && cause.code === "23505" && cause.constraint_name === SHOP_DOMAIN_UNIQUE_CONSTRAINT) {
      return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=error&reason=conflict`);
    }
    throw err;
```

- [ ] **Step 5: Change the meta callback invalid_state branch** in `meta.ts`.

```ts
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.redirect(`${process.env.APP_BASE_URL}/onboarding?meta=error&reason=invalid`);
  }
```

- [ ] **Step 6: Run tests — green.**

Run: `pnpm --filter @nova-os/api test -- integrations-shopify integrations-meta`
Expected: PASS (all failure paths now redirect; success paths still `302 …=connected`).

- [ ] **Step 7: Commit.**

```bash
git add apps/api/src/routes/integrations/shopify.ts apps/api/src/routes/integrations/meta.ts apps/api/src/routes/__tests__/integrations-shopify.test.ts apps/api/src/routes/__tests__/integrations-meta.test.ts
git commit -m "feat(api): OAuth callbacks redirect to /onboarding with an error reason on failure"
```

---

## Task 5: `use-onboarding` hook (replaces speculative `use-integrations`)

**Files:**
- Create: `apps/web/src/lib/hooks/use-onboarding.ts`
- Delete: `apps/web/src/lib/hooks/use-integrations.ts`
- Test: `apps/web/src/lib/hooks/use-onboarding.test.tsx`

**Interfaces:**
- Consumes: `apiClient<T>(path, options?: RequestInit & { params?: Record<string,string> })` from `@/lib/api-client`; the backend endpoints from T1–T4 + the existing `POST /api/integrations/bosta`, `GET /api/integrations/meta/ad-accounts`, `POST /api/integrations/meta/ad-account`, `PATCH /api/onboarding/complete`.
- Produces (imported by the cards T6/T7 and page T8):
  - `type OnboardingStatus = { shopify:{connected,shopDomain}, meta:{connected,adAccountSelected,adAccountId}, bosta:{connected}, canComplete }`
  - `type AdAccount = { id:string; name:string }`
  - `useOnboardingStatus()` → TanStack query of `OnboardingStatus`
  - `startShopify(shop:string): Promise<void>` / `startMeta(): Promise<void>` (navigate)
  - `useMetaAdAccounts(enabled:boolean)` → query `{ accounts: AdAccount[] }`
  - `useSelectAdAccount()` / `useConnectBosta()` / `useCompleteOnboarding()` mutations

- [ ] **Step 1: Write the failing test** `use-onboarding.test.tsx`.

```tsx
import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import React from "react";

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, "location", { writable: true, value: { href: "" } });
});

describe("use-onboarding", () => {
  it("startShopify fetches the authorize URL and navigates to it", async () => {
    apiClient.mockResolvedValueOnce({ authorizeUrl: "https://shopify/authorize" });
    const { startShopify } = await import("./use-onboarding");
    await startShopify("demo.myshopify.com");
    expect(apiClient).toHaveBeenCalledWith("/api/integrations/shopify/install", { params: { shop: "demo.myshopify.com" } });
    expect(window.location.href).toBe("https://shopify/authorize");
  });

  it("useCompleteOnboarding PATCHes complete, invalidates me, and routes home", async () => {
    apiClient.mockResolvedValueOnce({ status: "active" });
    const { useCompleteOnboarding } = await import("./use-onboarding");
    const { result } = renderHook(() => useCompleteOnboarding(), { wrapper });
    await result.current.mutateAsync();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/home"));
    expect(apiClient).toHaveBeenCalledWith("/api/onboarding/complete", { method: "PATCH" });
  });
});
```

- [ ] **Step 2: Run it — fails (module missing).**

Run: `pnpm --filter @nova-os/web test -- use-onboarding`
Expected: FAIL (`Cannot find module './use-onboarding'`).

- [ ] **Step 3: Create `use-onboarding.ts`.**

```ts
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";

export interface OnboardingStatus {
  shopify: { connected: boolean; shopDomain: string | null };
  meta: { connected: boolean; adAccountSelected: boolean; adAccountId: string | null };
  bosta: { connected: boolean };
  canComplete: boolean;
}

export interface AdAccount {
  id: string;
  name: string;
}

export function useOnboardingStatus() {
  return useQuery({
    queryKey: ["onboarding", "status"],
    queryFn: () => apiClient<OnboardingStatus>("/api/onboarding/status"),
    retry: false,
  });
}

export async function startShopify(shop: string): Promise<void> {
  const { authorizeUrl } = await apiClient<{ authorizeUrl: string }>("/api/integrations/shopify/install", { params: { shop } });
  window.location.href = authorizeUrl;
}

export async function startMeta(): Promise<void> {
  const { authorizeUrl } = await apiClient<{ authorizeUrl: string }>("/api/integrations/meta/connect");
  window.location.href = authorizeUrl;
}

export function useMetaAdAccounts(enabled: boolean) {
  return useQuery({
    queryKey: ["onboarding", "ad-accounts"],
    queryFn: () => apiClient<{ accounts: AdAccount[] }>("/api/integrations/meta/ad-accounts"),
    enabled,
    retry: false,
  });
}

export function useSelectAdAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (adAccountId: string) =>
      apiClient("/api/integrations/meta/ad-account", { method: "POST", body: JSON.stringify({ adAccountId }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding", "status"] }),
  });
}

export function useConnectBosta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (apiKey: string) =>
      apiClient("/api/integrations/bosta", { method: "POST", body: JSON.stringify({ apiKey }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding", "status"] }),
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiClient<{ status: string }>("/api/onboarding/complete", { method: "PATCH" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["me"] });
      router.replace("/home");
    },
  });
}
```

- [ ] **Step 4: Delete the speculative hook** (nothing imports it — verified during planning).

```bash
git rm apps/web/src/lib/hooks/use-integrations.ts
```

- [ ] **Step 5: Run tests + typecheck — green.**

Run: `pnpm --filter @nova-os/web test -- use-onboarding && pnpm --filter @nova-os/web typecheck`
Expected: PASS; typecheck clean.

- [ ] **Step 6: Commit.**

```bash
git add apps/web/src/lib/hooks/use-onboarding.ts apps/web/src/lib/hooks/use-onboarding.test.tsx
git commit -m "feat(web): use-onboarding hook (status + connect flows); drop speculative use-integrations"
```

---

## Task 6: Shopify + Bosta provider cards

**Files:**
- Create: `apps/web/src/components/onboarding/shopify-card.tsx`, `apps/web/src/components/onboarding/bosta-card.tsx`
- Test: `apps/web/src/components/onboarding/shopify-card.test.tsx`, `bosta-card.test.tsx`

**Interfaces:**
- Consumes: `startShopify`, `useConnectBosta`, `type OnboardingStatus` from `@/lib/hooks/use-onboarding`; shadcn `Card`/`Input`/`Button`/`Label`; `CheckCircle2` from `lucide-react`.
- Produces: `<ShopifyCard status={OnboardingStatus["shopify"]} />`, `<BostaCard status={OnboardingStatus["bosta"]} />` — consumed by the page (T8).

- [ ] **Step 1: Write the failing tests.**

`shopify-card.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const startShopify = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({ startShopify: (...a: unknown[]) => startShopify(...a) }));

import { ShopifyCard } from "./shopify-card";

beforeEach(() => vi.clearAllMocks());

describe("ShopifyCard", () => {
  it("shows the connected domain when connected", () => {
    render(<ShopifyCard status={{ connected: true, shopDomain: "azalee.myshopify.com" }} />);
    expect(screen.getByText("azalee.myshopify.com")).toBeInTheDocument();
  });

  it("connects with the entered domain", async () => {
    render(<ShopifyCard status={{ connected: false, shopDomain: null }} />);
    await userEvent.type(screen.getByLabelText(/store domain/i), "demo.myshopify.com");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(startShopify).toHaveBeenCalledWith("demo.myshopify.com");
  });
});
```

`bosta-card.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const mutateAsync = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({
  useConnectBosta: () => ({ mutateAsync, isPending: false }),
}));

import { BostaCard } from "./bosta-card";

beforeEach(() => vi.clearAllMocks());

describe("BostaCard", () => {
  it("shows an inline error when the key is rejected", async () => {
    mutateAsync.mockRejectedValueOnce(new Error("invalid_key"));
    render(<BostaCard status={{ connected: false }} />);
    await userEvent.type(screen.getByLabelText(/api key/i), "bad-key");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(await screen.findByText(/rejected this api key/i)).toBeInTheDocument();
  });

  it("submits the key on connect", async () => {
    mutateAsync.mockResolvedValueOnce({ ok: true });
    render(<BostaCard status={{ connected: false }} />);
    await userEvent.type(screen.getByLabelText(/api key/i), "good-key");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(mutateAsync).toHaveBeenCalledWith("good-key");
  });
});
```

- [ ] **Step 2: Run them — fail (modules missing).**

Run: `pnpm --filter @nova-os/web test -- shopify-card bosta-card`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Create `shopify-card.tsx`.**

```tsx
"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { startShopify, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function ShopifyCard({ status }: { status: OnboardingStatus["shopify"] }) {
  const [shop, setShop] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status.connected) {
    return (
      <Card className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <span className="font-medium">Shopify</span>
        </div>
        <span className="text-sm text-muted-foreground">{status.shopDomain}</span>
      </Card>
    );
  }

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      await startShopify(shop.trim());
    } catch {
      setError("Couldn't start Shopify connect. Check the store domain and try again.");
      setBusy(false);
    }
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Connect Shopify</div>
      <div className="space-y-1">
        <Label htmlFor="shop">Store domain</Label>
        <Input id="shop" placeholder="your-store.myshopify.com" value={shop} onChange={(e) => setShop(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={connect} disabled={busy || !shop.trim()}>{busy ? "Redirecting…" : "Connect"}</Button>
    </Card>
  );
}
```

- [ ] **Step 4: Create `bosta-card.tsx`.**

```tsx
"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useConnectBosta, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function BostaCard({ status }: { status: OnboardingStatus["bosta"] }) {
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const connect = useConnectBosta();

  if (status.connected) {
    return (
      <Card className="p-4 flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-green-600" />
        <span className="font-medium">Bosta</span>
      </Card>
    );
  }

  async function submit() {
    setError(null);
    try {
      await connect.mutateAsync(apiKey.trim());
    } catch {
      setError("Bosta rejected this API key.");
    }
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Connect Bosta</div>
      <div className="space-y-1">
        <Label htmlFor="bosta-key">API key</Label>
        <Input id="bosta-key" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={submit} disabled={connect.isPending || !apiKey.trim()}>{connect.isPending ? "Checking…" : "Connect"}</Button>
    </Card>
  );
}
```

- [ ] **Step 5: Run tests + typecheck — green.**

Run: `pnpm --filter @nova-os/web test -- shopify-card bosta-card && pnpm --filter @nova-os/web typecheck`
Expected: PASS; typecheck clean.

- [ ] **Step 6: Commit.**

```bash
git add apps/web/src/components/onboarding/shopify-card.tsx apps/web/src/components/onboarding/shopify-card.test.tsx apps/web/src/components/onboarding/bosta-card.tsx apps/web/src/components/onboarding/bosta-card.test.tsx
git commit -m "feat(web): Shopify + Bosta onboarding cards"
```

---

## Task 7: Meta provider card (connect → ad-account picker)

**Files:**
- Create: `apps/web/src/components/onboarding/meta-card.tsx`
- Test: `apps/web/src/components/onboarding/meta-card.test.tsx`

**Interfaces:**
- Consumes: `startMeta`, `useMetaAdAccounts`, `useSelectAdAccount`, `type OnboardingStatus` from `@/lib/hooks/use-onboarding`; shadcn `Card`/`Button`/`Label`/`Select*`; `CheckCircle2`.
- Produces: `<MetaCard status={OnboardingStatus["meta"]} />` — consumed by the page (T8).
- Three render states: **not connected** → "Connect with Meta"; **connected, no ad-account** → ad-account `Select` + Save; **connected + selected** → ✓ with the account id.

- [ ] **Step 1: Write the failing test** (per the Global Constraint, do NOT drive the Radix `Select` popover; assert the wiring around it).

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const startMeta = vi.fn();
const mutate = vi.fn();
let adAccounts: { data?: { accounts: { id: string; name: string }[] }; isLoading: boolean } = { data: { accounts: [] }, isLoading: false };
vi.mock("@/lib/hooks/use-onboarding", () => ({
  startMeta: (...a: unknown[]) => startMeta(...a),
  useMetaAdAccounts: () => adAccounts,
  useSelectAdAccount: () => ({ mutate, isPending: false }),
}));

import { MetaCard } from "./meta-card";

beforeEach(() => {
  vi.clearAllMocks();
  adAccounts = { data: { accounts: [] }, isLoading: false };
});

describe("MetaCard", () => {
  it("connects when not yet connected", async () => {
    render(<MetaCard status={{ connected: false, adAccountSelected: false, adAccountId: null }} />);
    await userEvent.click(screen.getByRole("button", { name: /connect with meta/i }));
    expect(startMeta).toHaveBeenCalled();
  });

  it("shows the ad-account picker when connected without a selection", () => {
    adAccounts = { data: { accounts: [{ id: "111", name: "Brand A" }] }, isLoading: false };
    render(<MetaCard status={{ connected: true, adAccountSelected: false, adAccountId: null }} />);
    expect(screen.getByText(/choose an ad account/i)).toBeInTheDocument();
    // Save is disabled until a selection is made.
    expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
  });

  it("shows the chosen account when selected", () => {
    render(<MetaCard status={{ connected: true, adAccountSelected: true, adAccountId: "111" }} />);
    expect(screen.getByText("111")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it — fails (module missing).**

Run: `pnpm --filter @nova-os/web test -- meta-card`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Create `meta-card.tsx`.**

```tsx
"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { startMeta, useMetaAdAccounts, useSelectAdAccount, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function MetaCard({ status }: { status: OnboardingStatus["meta"] }) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const accounts = useMetaAdAccounts(status.connected && !status.adAccountSelected);
  const save = useSelectAdAccount();

  if (status.connected && status.adAccountSelected) {
    return (
      <Card className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <span className="font-medium">Meta</span>
        </div>
        <span className="text-sm text-muted-foreground">{status.adAccountId}</span>
      </Card>
    );
  }

  if (!status.connected) {
    async function connect() {
      setBusy(true);
      try {
        await startMeta();
      } catch {
        setBusy(false);
      }
    }
    return (
      <Card className="p-4 space-y-3">
        <div className="font-medium">Connect Meta</div>
        <Button onClick={connect} disabled={busy}>{busy ? "Redirecting…" : "Connect with Meta"}</Button>
      </Card>
    );
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Choose an ad account</div>
      <div className="space-y-1">
        <Label>Ad account</Label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger>
            <SelectValue placeholder={accounts.isLoading ? "Loading…" : "Select an ad account"} />
          </SelectTrigger>
          <SelectContent>
            {(accounts.data?.accounts ?? []).map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button onClick={() => save.mutate(selected)} disabled={!selected || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
    </Card>
  );
}
```

- [ ] **Step 4: Run tests + typecheck — green.**

Run: `pnpm --filter @nova-os/web test -- meta-card && pnpm --filter @nova-os/web typecheck`
Expected: PASS; typecheck clean.

- [ ] **Step 5: Commit.**

```bash
git add apps/web/src/components/onboarding/meta-card.tsx apps/web/src/components/onboarding/meta-card.test.tsx
git commit -m "feat(web): Meta onboarding card with ad-account picker"
```

---

## Task 8: Onboarding page (compose cards + Finish + redirect handling)

**Files:**
- Modify (replace stub): `apps/web/src/app/(auth)/onboarding/page.tsx`
- Test: `apps/web/src/app/(auth)/onboarding/onboarding.test.tsx`

**Interfaces:**
- Consumes: `useAuth` (`status`) from `@/lib/hooks/use-auth`; `useOnboardingStatus`, `useCompleteOnboarding` from `@/lib/hooks/use-onboarding`; the three cards; `toast` from `sonner`; `useRouter`/`useSearchParams` from `next/navigation`.
- Behavior: wraps the `useSearchParams` consumer in `<Suspense>`; if `useAuth().status === "active"` → `router.replace("/home")`; renders the three cards + Finish (disabled until `data.canComplete`); on mount reads `?<provider>=connected|error(&reason)` → toast + `history.replaceState(null,"","/onboarding")`.

- [ ] **Step 1: Write the failing test** (mock the three cards to stubs so the page test stays focused on composition + query-param + gating logic).

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const replace = vi.fn();
let searchParams = new URLSearchParams("");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => searchParams,
}));

const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("sonner", () => ({ toast }));

let authStatus: string | null = "onboarding";
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => ({ status: authStatus }) }));

let statusData: unknown = { shopify: { connected: false, shopDomain: null }, meta: { connected: false, adAccountSelected: false, adAccountId: null }, bosta: { connected: false }, canComplete: false };
const completeMutate = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({
  useOnboardingStatus: () => ({ data: statusData, isLoading: false, isError: false }),
  useCompleteOnboarding: () => ({ mutate: completeMutate, isPending: false }),
}));

vi.mock("@/components/onboarding/shopify-card", () => ({ ShopifyCard: () => <div>shopify-card</div> }));
vi.mock("@/components/onboarding/meta-card", () => ({ MetaCard: () => <div>meta-card</div> }));
vi.mock("@/components/onboarding/bosta-card", () => ({ BostaCard: () => <div>bosta-card</div> }));

import OnboardingPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  searchParams = new URLSearchParams("");
  authStatus = "onboarding";
  statusData = { shopify: { connected: false, shopDomain: null }, meta: { connected: false, adAccountSelected: false, adAccountId: null }, bosta: { connected: false }, canComplete: false };
  window.history.replaceState = vi.fn();
});

describe("OnboardingPage", () => {
  it("renders the three cards and a disabled Finish until canComplete", () => {
    render(<OnboardingPage />);
    expect(screen.getByText("shopify-card")).toBeInTheDocument();
    expect(screen.getByText("meta-card")).toBeInTheDocument();
    expect(screen.getByText("bosta-card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /finish/i })).toBeDisabled();
  });

  it("enables Finish and completes when canComplete", async () => {
    statusData = { shopify: { connected: true, shopDomain: "d" }, meta: { connected: true, adAccountSelected: true, adAccountId: "1" }, bosta: { connected: true }, canComplete: true };
    render(<OnboardingPage />);
    await userEvent.click(screen.getByRole("button", { name: /finish/i }));
    expect(completeMutate).toHaveBeenCalled();
  });

  it("toasts success and cleans the URL on ?shopify=connected", () => {
    searchParams = new URLSearchParams("shopify=connected");
    render(<OnboardingPage />);
    expect(toast.success).toHaveBeenCalled();
    expect(window.history.replaceState).toHaveBeenCalledWith(null, "", "/onboarding");
  });

  it("toasts the conflict message on ?shopify=error&reason=conflict", () => {
    searchParams = new URLSearchParams("shopify=error&reason=conflict");
    render(<OnboardingPage />);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/already connected/i));
  });

  it("redirects an already-active org to /home", () => {
    authStatus = "active";
    render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/home");
  });
});
```

- [ ] **Step 2: Run it — fails (stub page has no cards/Finish).**

Run: `pnpm --filter @nova-os/web test -- onboarding.test`
Expected: FAIL.

- [ ] **Step 3: Replace `page.tsx`.**

```tsx
"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/hooks/use-auth";
import { useOnboardingStatus, useCompleteOnboarding } from "@/lib/hooks/use-onboarding";
import { ShopifyCard } from "@/components/onboarding/shopify-card";
import { MetaCard } from "@/components/onboarding/meta-card";
import { BostaCard } from "@/components/onboarding/bosta-card";

const PROVIDER_LABEL: Record<string, string> = { shopify: "Shopify", meta: "Meta" };

function useConnectResultToast() {
  const params = useSearchParams();
  useEffect(() => {
    const provider = ["shopify", "meta"].find((p) => params.get(p));
    if (!provider) return;
    const value = params.get(provider);
    if (value === "connected") {
      toast.success(`${PROVIDER_LABEL[provider]} connected`);
    } else if (value === "error") {
      const reason = params.get("reason");
      toast.error(reason === "conflict" ? "This store is already connected to another account." : "Couldn't connect. Please try again.");
    }
    window.history.replaceState(null, "", "/onboarding");
  }, [params]);
}

function OnboardingInner() {
  const router = useRouter();
  const { status: orgStatus } = useAuth();
  useConnectResultToast();
  const { data, isLoading, isError } = useOnboardingStatus();
  const complete = useCompleteOnboarding();

  useEffect(() => {
    if (orgStatus === "active") router.replace("/home");
  }, [orgStatus, router]);

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  }
  if (isError || !data) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Couldn&apos;t load onboarding. Refresh to try again.</div>;
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-lg p-6 space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold">Let&apos;s connect your data</h1>
          <p className="text-sm text-muted-foreground">Connect all three to finish setup.</p>
        </div>
        <ShopifyCard status={data.shopify} />
        <MetaCard status={data.meta} />
        <BostaCard status={data.bosta} />
        <Button className="w-full" disabled={!data.canComplete || complete.isPending} onClick={() => complete.mutate()}>
          {complete.isPending ? "Finishing…" : "Finish"}
        </Button>
      </Card>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingInner />
    </Suspense>
  );
}
```

- [ ] **Step 4: Run tests, typecheck, and build — green.**

Run: `pnpm --filter @nova-os/web test -- onboarding.test && pnpm --filter @nova-os/web typecheck && pnpm --filter @nova-os/web build`
Expected: PASS; typecheck clean; build compiles all routes (the `useSearchParams` Suspense wrap prevents the Next 15 build error).

- [ ] **Step 5: Commit.**

```bash
git add "apps/web/src/app/(auth)/onboarding/page.tsx" "apps/web/src/app/(auth)/onboarding/onboarding.test.tsx"
git commit -m "feat(web): onboarding wizard page (checklist + finish + redirect handling)"
```

---

## Task 9: Delete the stale `(auth)/setup` page

**Files:**
- Delete: `apps/web/src/app/(auth)/setup/page.tsx` (and the now-empty `setup/` dir)

**Interfaces:** none — this page is dead (no route or component links to `/setup`, verified during planning). `/onboarding` supersedes it.

- [ ] **Step 1: Re-verify nothing links to `/setup`.**

Run: `grep -rn "setup" apps/web/src --include="*.tsx" --include="*.ts" | grep -iE "push\(|href|replace\(|/setup" | grep -v "(auth)/setup/page.tsx"`
Expected: no output. (If any reference exists, STOP and report — do not delete.)

- [ ] **Step 2: Delete the page.**

```bash
git rm "apps/web/src/app/(auth)/setup/page.tsx"
```

- [ ] **Step 3: Typecheck + build — green.**

Run: `pnpm --filter @nova-os/web typecheck && pnpm --filter @nova-os/web build`
Expected: PASS; the `/setup` route is gone; all other routes still compile.

- [ ] **Step 4: Commit.**

```bash
git commit -m "chore(web): remove stale (auth)/setup page superseded by /onboarding"
```

---

## Final verification (after all tasks)

- `pnpm --filter @nova-os/api test` — all api route tests pass (incl. the new/updated integration + onboarding tests).
- `pnpm --filter @nova-os/web test` — full web suite passes (Plan 5 suites + the new hook/card/page suites).
- `pnpm --filter @nova-os/web typecheck && pnpm --filter @nova-os/web build` — clean; all routes compile.
- Manual trace (no local AWS needed for reasoning): `status:"onboarding"` org → AuthGuard → `/onboarding` → connect each provider (OAuth legs full-page-navigate and return via `?<provider>=connected`; Bosta/ad-account are in-page) → `canComplete` enables Finish → `PATCH /complete` → `["me"]` invalidated → `useAuth` sees `status:"active"` → `router.replace("/home")` → AuthGuard admits the dashboard.
