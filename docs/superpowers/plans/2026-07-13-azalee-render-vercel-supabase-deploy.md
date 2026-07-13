# Azalee Deployment (Render + Vercel + Supabase) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the `2026-06-30-onboarding` branch as a live single-tenant Azalee instance — API on Render, web on Vercel, Postgres on Supabase — with real Cognito login + roles, keeping AWS Cognito and Secrets Manager (the "pragmatic hybrid").

**Architecture:** The Hono API runs as a long-running Node process on Render (via `@hono/node-server`), the Next.js dashboard runs on Vercel, and Postgres lives on Supabase with RLS enforced. Auth stays on a Cognito user pool; per-tenant integration tokens stay in AWS Secrets Manager. Azalee is seeded directly as the single active org (existing tokens loaded into Secrets Manager) so the pending official Shopify/Meta OAuth apps are not a blocker.

**Tech Stack:** Hono, `@hono/node-server`, Next.js 15, Drizzle + postgres-js, Supabase Postgres, AWS Cognito (`amazon-cognito-identity-js` + `jose`), AWS Secrets Manager, Render (web service + cron), Vercel.

**Design doc:** `docs/superpowers/specs/2026-07-13-azalee-standalone-deployment-design.md` (Model 2). Note: that spec's compute/DB targets are superseded by this stack (Render/Vercel/Supabase); the tenancy, auth, secrets-seeding, and "grows into SaaS" reasoning still hold.

## Global Constraints

- Branch: **`2026-06-30-onboarding`** — all work happens here.
- ESM everywhere; **intra-package imports use `.js` suffix** even from `.ts` source. Do not "fix" this.
- TypeScript `strict: true`. Node target **node22**.
- Money is strings (Postgres `numeric` ↔ JS string). Never introduce float math on money.
- Inserts must pass `orgId` explicitly (RLS filters reads, not writes).
- Region for all AWS resources: **`me-south-1`**.
- The Cognito **ID token** (not access token) must contain `custom:org_id` and `custom:role`; audience = app client id; issuer = the pool. The web sends the ID token as `Authorization: Bearer <idToken>`.
- No raw provider keys committed to git. Ever.
- Run `pnpm --filter @nova-os/api test` and `pnpm --filter @nova-os/api typecheck` before each API commit; equivalently for other packages.

---

## File Structure

**Created:**
- `apps/api/src/lib/runtime.ts` — single source of truth for "are we in production" (env-based).
- `apps/api/src/lib/runtime.test.ts` — tests for the flag.
- `apps/api/src/lib/cors-config.ts` — computes the allowed CORS origins from env.
- `apps/api/src/lib/cors-config.test.ts` — tests for origin list.
- `apps/api/src/lib/meta-env.ts` — reads Meta token/account from `process.env` first, then `.env.local` fallback (DRYs the duplicated readers in two routes).
- `apps/api/src/lib/meta-env.test.ts` — tests precedence.
- `apps/api/src/server.ts` — production Node entrypoint (listens on `process.env.PORT`).
- `apps/sync-worker/src/cli.ts` — CLI wrapper so a Render cron can run `node dist/cli.js sync|nightly`.
- `apps/sync-worker/src/cli.test.ts` — tests argv parsing.
- `scripts/seed-azalee.mjs` — one-time: create Azalee org + user rows + push tokens to Secrets Manager + write ARNs.
- `infra/supabase/nova_app_role.sql` — creates the non-superuser DB role the app connects as.
- `render.yaml` — Render blueprint (api web service + sync cron).

**Modified:**
- `apps/api/src/index.ts` — use `runtime.ts` for the dev/prod switch; apply CORS in production from `cors-config.ts`.
- `apps/api/src/middleware/org-context.ts` — use `runtime.ts` for the dev/prod switch (so RLS transaction path runs on Render).
- `apps/api/src/routes/finance.ts` — use `meta-env.ts` instead of the inline `.env.local` reader.
- `apps/api/src/routes/product-analysis.ts` — use `meta-env.ts` instead of `loadEnv()`.
- `apps/api/package.json` — add `build:server` + `start` scripts.
- `apps/sync-worker/package.json` — add `build` + a `start` (cli) script.

---

## Task 1: Environment-based production flag

Today both `apps/api/src/index.ts:36` and `apps/api/src/middleware/org-context.ts:16` compute `isDev = !process.env.AWS_LAMBDA_FUNCTION_NAME`. On Render there is no Lambda name, so the API would wrongly run in dev mode: hardcoded owner auth, localhost-only CORS, and RLS skipped. Replace with an explicit, testable flag that is backward-compatible with Lambda.

**Files:**
- Create: `apps/api/src/lib/runtime.ts`
- Test: `apps/api/src/lib/runtime.test.ts`

**Interfaces:**
- Produces: `isProd(): boolean` — `true` when `APP_ENV === "production"`; if `APP_ENV` is unset, falls back to Lambda detection (`!!process.env.AWS_LAMBDA_FUNCTION_NAME`).

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/lib/runtime.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { isProd } from "./runtime.js";

afterEach(() => vi.unstubAllEnvs());

describe("isProd", () => {
  it("is true when APP_ENV=production", () => {
    vi.stubEnv("APP_ENV", "production");
    expect(isProd()).toBe(true);
  });

  it("is false when APP_ENV=development", () => {
    vi.stubEnv("APP_ENV", "development");
    expect(isProd()).toBe(false);
  });

  it("falls back to Lambda detection when APP_ENV is unset", () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "nova-os-api");
    expect(isProd()).toBe(true);
  });

  it("is false locally when neither is set", () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    expect(isProd()).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/runtime.test.ts`
Expected: FAIL — cannot resolve `./runtime.js`.

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/lib/runtime.ts
/**
 * True in production. Explicit APP_ENV wins; otherwise fall back to the legacy
 * Lambda-name heuristic so existing Lambda deploys keep working unchanged.
 */
export function isProd(): boolean {
  const appEnv = process.env.APP_ENV;
  if (appEnv) return appEnv === "production";
  return !!process.env.AWS_LAMBDA_FUNCTION_NAME;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/runtime.test.ts`
Expected: PASS (4 passed).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/lib/runtime.ts apps/api/src/lib/runtime.test.ts
git commit -m "feat(api): env-based isProd flag (APP_ENV, Lambda fallback)"
```

---

## Task 2: Allowed CORS origins from env

On Render the API is hit cross-origin from the Vercel domain, so CORS must be applied in production (today it is dev-only, hardcoded to `http://localhost:3000`). Compute origins from `WEB_ORIGIN`.

**Files:**
- Create: `apps/api/src/lib/cors-config.ts`
- Test: `apps/api/src/lib/cors-config.test.ts`

**Interfaces:**
- Produces: `corsOrigins(): string[]` — `["http://localhost:3000"]` plus `WEB_ORIGIN` if set (deduped).

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/lib/cors-config.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { corsOrigins } from "./cors-config.js";

afterEach(() => vi.unstubAllEnvs());

describe("corsOrigins", () => {
  it("includes localhost by default", () => {
    vi.stubEnv("WEB_ORIGIN", "");
    expect(corsOrigins()).toEqual(["http://localhost:3000"]);
  });

  it("adds WEB_ORIGIN when set", () => {
    vi.stubEnv("WEB_ORIGIN", "https://azalee.vercel.app");
    expect(corsOrigins()).toEqual(["http://localhost:3000", "https://azalee.vercel.app"]);
  });

  it("dedupes when WEB_ORIGIN equals localhost", () => {
    vi.stubEnv("WEB_ORIGIN", "http://localhost:3000");
    expect(corsOrigins()).toEqual(["http://localhost:3000"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/cors-config.test.ts`
Expected: FAIL — cannot resolve `./cors-config.js`.

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/lib/cors-config.ts
export function corsOrigins(): string[] {
  const origins = ["http://localhost:3000"];
  const web = process.env.WEB_ORIGIN;
  if (web && !origins.includes(web)) origins.push(web);
  return origins;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/cors-config.test.ts`
Expected: PASS (3 passed).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/lib/cors-config.ts apps/api/src/lib/cors-config.test.ts
git commit -m "feat(api): compute CORS origins from WEB_ORIGIN"
```

---

## Task 3: Wire the flag + CORS into the app

Apply Task 1 and Task 2 in `index.ts`, and switch `org-context.ts` to the shared flag so the RLS transaction path runs on Render.

**Files:**
- Modify: `apps/api/src/index.ts:36`, `apps/api/src/index.ts:42-47`, `apps/api/src/index.ts:52`
- Modify: `apps/api/src/middleware/org-context.ts:16`

**Interfaces:**
- Consumes: `isProd()` from `./lib/runtime.js`; `corsOrigins()` from `./lib/cors-config.js`.

- [ ] **Step 1: Update `index.ts` imports + flag + CORS**

Add these imports near the top (with the other local imports), replace line 36's `isDev`, and replace the dev-only CORS block (42–47) with an always-on CORS. New relevant section:

```typescript
import { isProd } from "./lib/runtime.js";
import { corsOrigins } from "./lib/cors-config.js";
// ...existing imports...

const isDev = !isProd();

const app = new Hono<Env>();

app.onError(errorHandler);

// CORS applies in every environment; origins come from env (Vercel domain in prod).
app.use(
  "/api/*",
  cors({ origin: corsOrigins(), credentials: true })
);
```

Leave the `authGuard` ternary body unchanged — it already selects `devAuthMiddleware` when `isDev` and the Cognito verifier otherwise. Only its input (`isDev`) changed.

- [ ] **Step 2: Update `org-context.ts` flag**

In `apps/api/src/middleware/org-context.ts`, add the import at the top and replace line 16:

```typescript
import { isProd } from "../lib/runtime.js"; // add with the other imports at top
// remove: const isDev = !process.env.AWS_LAMBDA_FUNCTION_NAME;
const isDev = !isProd();
```

- [ ] **Step 3: Typecheck + full API test run**

Run: `pnpm --filter @nova-os/api typecheck && pnpm --filter @nova-os/api test`
Expected: typecheck clean; all existing tests PASS.

- [ ] **Step 4: Manual dev smoke (still works locally)**

Run: `pnpm --filter @nova-os/api dev` in one shell, then:
`curl -s localhost:3001/health`
Expected: `{"status":"ok"}` (dev mode unchanged since `APP_ENV` unset locally).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/index.ts apps/api/src/middleware/org-context.ts
git commit -m "feat(api): drive dev/prod + CORS from APP_ENV so Render runs prod auth + RLS"
```

---

## Task 4: Meta creds from env (fix `.env.local` disk read)

`finance.ts:136-144` and `product-analysis.ts:20-35` read Meta token/account by `readFileSync` of `.env.local` at the repo root. That file does not exist on Render, so ad-spend silently becomes 0 (finance) and product ad metrics vanish. DRY both into one helper that prefers `process.env`.

**Files:**
- Create: `apps/api/src/lib/meta-env.ts`
- Test: `apps/api/src/lib/meta-env.test.ts`
- Modify: `apps/api/src/routes/finance.ts:136-144`
- Modify: `apps/api/src/routes/product-analysis.ts:20-35`

**Interfaces:**
- Produces: `metaCreds(): { token: string; account: string }` — reads `process.env.META_ACCESS_TOKEN` / `META_AD_ACCOUNT_ID`; if either is empty, falls back to parsing `.env.local` at the repo root (best-effort, for local dev); returns `""` for anything missing.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/api/src/lib/meta-env.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { metaCreds } from "./meta-env.js";

afterEach(() => vi.unstubAllEnvs());

describe("metaCreds", () => {
  it("prefers process.env", () => {
    vi.stubEnv("META_ACCESS_TOKEN", "tok-env");
    vi.stubEnv("META_AD_ACCOUNT_ID", "act_123");
    expect(metaCreds()).toEqual({ token: "tok-env", account: "act_123" });
  });

  it("returns strings when nothing is set and no file exists", () => {
    vi.stubEnv("META_ACCESS_TOKEN", "");
    vi.stubEnv("META_AD_ACCOUNT_ID", "");
    const r = metaCreds();
    // In CI there is no repo-root .env.local; values are strings (possibly empty).
    expect(typeof r.token).toBe("string");
    expect(typeof r.account).toBe("string");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/meta-env.test.ts`
Expected: FAIL — cannot resolve `./meta-env.js`.

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/api/src/lib/meta-env.ts
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

function fromFile(): Record<string, string> {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
    const content = readFileSync(resolve(root, ".env.local"), "utf-8");
    const map: Record<string, string> = {};
    for (const line of content.split("\n")) {
      const [k, ...rest] = line.split("=");
      if (k && rest.length) map[k.trim()] = rest.join("=").trim();
    }
    return map;
  } catch {
    return {};
  }
}

export function metaCreds(): { token: string; account: string } {
  let token = process.env.META_ACCESS_TOKEN || "";
  let account = process.env.META_AD_ACCOUNT_ID || "";
  if (!token || !account) {
    const file = fromFile();
    token = token || file.META_ACCESS_TOKEN || "";
    account = account || file.META_AD_ACCOUNT_ID || "";
  }
  return { token, account };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api exec vitest run src/lib/meta-env.test.ts`
Expected: PASS (2 passed).

- [ ] **Step 5: Use it in `finance.ts`**

Add `import { metaCreds } from "../lib/meta-env.js";` near the top imports. Inside the `try` block (~lines 136–144), replace the `readFileSync`/`envMap`/`tk`/`acct` lines with:

```typescript
const { token: tk, account: acct } = metaCreds();
```

Delete the now-unused dynamic `import("fs")`/`import("path")`/`import("url")` and `envContent`/`envMap` lines in that block.

- [ ] **Step 6: Use it in `product-analysis.ts`**

Add `import { metaCreds } from "../lib/meta-env.js";` near the top. Replace the `loadEnv()` function call + the `envVars`/`META_TOKEN`/`META_ACCOUNT` lines (20–35) with:

```typescript
const { token: META_TOKEN, account: META_ACCOUNT } = metaCreds();
```

Remove the now-dead `loadEnv` function and its `fs`/`path`/`url` imports if unused elsewhere in the file.

- [ ] **Step 7: Typecheck + full API test**

Run: `pnpm --filter @nova-os/api typecheck && pnpm --filter @nova-os/api test`
Expected: typecheck clean; all tests PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/lib/meta-env.ts apps/api/src/lib/meta-env.test.ts apps/api/src/routes/finance.ts apps/api/src/routes/product-analysis.ts
git commit -m "fix(api): read Meta creds from env (works on Render, not just .env.local)"
```

---

## Task 5: Production API entrypoint + Render scripts

`src/dev.ts` already serves the app via `@hono/node-server` on a hardcoded port 3001. Add a production entry that honors Render's `$PORT`, plus build/start scripts.

**Files:**
- Create: `apps/api/src/server.ts`
- Modify: `apps/api/package.json` (scripts)

**Interfaces:**
- Consumes: `app` (default export) from `./index.js`.
- Produces: a process that listens on `process.env.PORT` (default 3001) and logs the bound port.

- [ ] **Step 1: Write the server entry**

```typescript
// apps/api/src/server.ts
import { serve } from "@hono/node-server";
import app from "./index.js";

const port = Number(process.env.PORT) || 3001;

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Nova OS API listening on :${info.port}`);
});
```

- [ ] **Step 2: Add build + start scripts**

In `apps/api/package.json`, add to `scripts` (keep existing ones):

```json
"build:server": "esbuild src/server.ts --bundle --platform=node --target=node22 --outfile=dist/server.js --format=esm --external:@aws-sdk/*",
"start": "node dist/server.js"
```

- [ ] **Step 3: Build the server bundle**

Run: `pnpm --filter @nova-os/api build:server`
Expected: writes `apps/api/dist/server.js` with no errors.

- [ ] **Step 4: Smoke test the built server**

Run (from repo root, with a reachable Postgres in `DATABASE_URL`): `PORT=3005 node apps/api/dist/server.js &` then `curl -s localhost:3005/health`
Expected: `{"status":"ok"}`. Kill the process afterward.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/server.ts apps/api/package.json
git commit -m "feat(api): production Node entrypoint + build:server/start scripts for Render"
```

---

## Task 6: Sync-worker CLI for Render cron

The sync-worker exports a Lambda-shaped `handler({type})`. Render cron runs shell commands, so add a CLI that maps an argv into a `handler` call. It covers Bosta + Meta polling and nightly metrics (Shopify recurring sync is a documented follow-up — see Task 12).

**Files:**
- Create: `apps/sync-worker/src/cli.ts`
- Create: `apps/sync-worker/src/cli.test.ts`
- Modify: `apps/sync-worker/package.json` (add `build` + `start`, and `test` if absent)

**Interfaces:**
- Consumes: `handler` from `./index.js`.
- Produces: `parseType(argv: string[]): "sync" | "nightly"` — reads `argv[2]`; throws on anything else.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/sync-worker/src/cli.test.ts
import { describe, expect, it } from "vitest";
import { parseType } from "./cli.js";

describe("parseType", () => {
  it("accepts sync", () => expect(parseType(["node", "cli", "sync"])).toBe("sync"));
  it("accepts nightly", () => expect(parseType(["node", "cli", "nightly"])).toBe("nightly"));
  it("rejects unknown", () => expect(() => parseType(["node", "cli", "wat"])).toThrow());
  it("rejects missing", () => expect(() => parseType(["node", "cli"])).toThrow());
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/sync-worker exec vitest run src/cli.test.ts`
Expected: FAIL — cannot resolve `./cli.js`. (If vitest is not configured for this package, add `"test": "vitest run --passWithNoTests"` and a dev dependency on `vitest` mirroring `apps/api`, then re-run.)

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/sync-worker/src/cli.ts
import { handler } from "./index.js";

export function parseType(argv: string[]): "sync" | "nightly" {
  const t = argv[2];
  if (t === "sync" || t === "nightly") return t;
  throw new Error(`Usage: cli <sync|nightly> (got: ${t ?? "<none>"})`);
}

// Only run when invoked directly, not when imported by the test.
if (process.argv[1] && process.argv[1].endsWith("cli.js")) {
  const type = parseType(process.argv);
  handler({ type })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/sync-worker exec vitest run src/cli.test.ts`
Expected: PASS (4 passed).

- [ ] **Step 5: Add build + start scripts**

In `apps/sync-worker/package.json` `scripts`:

```json
"build": "esbuild src/cli.ts --bundle --platform=node --target=node22 --outfile=dist/cli.js --format=esm --external:@aws-sdk/*",
"start": "node dist/cli.js"
```

- [ ] **Step 6: Build + commit**

Run: `pnpm --filter @nova-os/sync-worker build` (expect `dist/cli.js` written).

```bash
git add apps/sync-worker/src/cli.ts apps/sync-worker/src/cli.test.ts apps/sync-worker/package.json
git commit -m "feat(sync-worker): CLI entry (sync|nightly) for Render cron"
```

---

## Task 7: Provision Supabase + non-superuser app role

Supabase's default `postgres` user is a superuser and **bypasses RLS** (confirmed by the header of `0004_rls_policies.sql`). Because `FORCE ROW LEVEL SECURITY` is on, the app must connect as a **non-superuser** role for tenant isolation to actually apply. Migrations run as the owner; the app runtime uses `nova_app`.

**Files:**
- Create: `infra/supabase/nova_app_role.sql`

- [ ] **Step 1: Create the Supabase project**

In the Supabase dashboard, create a project in the region with lowest latency to Egypt (Supabase has no Bahrain region; an EU region such as `eu-central-1` is a reasonable pick). Note the **project ref**, DB password, and both connection strings (Direct and Session pooler). Append `?sslmode=require` to whichever the app uses.

- [ ] **Step 2: Run all Drizzle migrations against Supabase (as owner)**

From repo root, with `DATABASE_URL` set to the **Direct** connection string (owner/`postgres`):

Run: `DATABASE_URL="postgres://postgres:<pw>@db.<ref>.supabase.co:5432/postgres?sslmode=require" pnpm --filter @nova-os/db exec drizzle-kit migrate`
Expected: migrations `0001`…`0005` applied (RLS enabled + forced on all tenant tables).

Verify: in the Supabase SQL editor, `select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in ('orders','organizations');` → `rowsecurity = true`.

- [ ] **Step 3: Write the app role SQL**

```sql
-- infra/supabase/nova_app_role.sql
-- App connects as this NON-superuser role so RLS (FORCE) actually applies.
-- Run once, as the project owner, after migrations.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nova_app') THEN
    CREATE ROLE nova_app LOGIN PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO nova_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nova_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO nova_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nova_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO nova_app;
-- nova_app must NOT be superuser and must NOT have BYPASSRLS (default for CREATE ROLE).
```

- [ ] **Step 4: Apply the role SQL + verify RLS bites**

Paste `infra/supabase/nova_app_role.sql` into the Supabase SQL editor (replace the password) and run it. Then verify:

```sql
set role nova_app;
select count(*) from orders;                         -- expect 0 (no org context set)
select set_config('app.current_org','00000000-0000-0000-0000-000000000001', true);
select count(*) from orders;                         -- expect Azalee's rows (0 until Task 10 backfill)
reset role;
```

- [ ] **Step 5: Commit the role SQL (placeholder password only)**

```bash
git add infra/supabase/nova_app_role.sql
git commit -m "chore(infra): Supabase non-superuser app role for RLS enforcement"
```

- [ ] **Step 6: Record the app connection string**

The app's `DATABASE_URL` will be the **Session pooler** string (IPv4, reachable from Render) with username `nova_app` and `?sslmode=require`. Keep it out of git; it goes into Render env in Task 10.

---

## Task 8: Provision the Cognito user pool + Azalee users

Create the pool the API verifies against and the web logs into. The ID token must carry `custom:org_id` and `custom:role`. (Cloud provisioning — no code/commit.)

- [ ] **Step 1: Create the user pool (me-south-1)**

Create a Cognito user pool in `me-south-1`. Add two **custom attributes**: `org_id` (string) and `role` (string), both mutable. Sign-in with email.

- [ ] **Step 2: Create an app client with NO secret**

`amazon-cognito-identity-js` (browser SRP) cannot use a client secret. Create an app client **without** a secret, with `ALLOW_USER_SRP_AUTH` and `ALLOW_REFRESH_TOKEN_AUTH` enabled. Record `USER_POOL_ID` and `CLIENT_ID`.

- [ ] **Step 3: Pre-create Azalee users**

For each Azalee teammate, create a user and set attributes:
- `email`, `email_verified=true`
- `custom:org_id = 00000000-0000-0000-0000-000000000001` (the Azalee org id — matches the dev seed and existing data)
- `custom:role` ∈ `owner` | `operations` | `finance` | `viewer`
Set a permanent password (or force change on first login). **Record each user's `sub`** — it becomes the `users.id` in Task 9.

- [ ] **Step 4: Verify a token carries the claims**

Sign in once and decode the **ID token** at jwt.io.
Expected: payload has `custom:org_id`, `custom:role`, `token_use: "id"`, `aud` = your client id, `iss` = `https://cognito-idp.me-south-1.amazonaws.com/<pool>`.

---

## Task 9: Seed script — Azalee org, users, and Secrets Manager tokens

Insert the Azalee org + user rows, and push Azalee's existing provider tokens (from `.env.local`) into AWS Secrets Manager, writing the ARNs onto the org so the app treats Azalee as already-connected (skips the OAuth wizard).

**Files:**
- Create: `scripts/seed-azalee.mjs`

**Interfaces:**
- Reads env: `DATABASE_URL` (Supabase owner/direct — needs INSERT + ability to write regardless of RLS), `AWS_REGION=me-south-1`, and Azalee tokens (`SHOPIFY_DOMAIN`, `SHOPIFY_ACCESS_TOKEN`, `BOSTA_API_KEY`, `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`).
- Writes: `organizations` row (id `…0001`, `status='active'`, `shopify_domain`, three `*_secret_arn`, `meta_ad_account_id`); `users` rows matching the Cognito users; three Secrets Manager secrets `nova-os/<orgId>/{shopify,meta,bosta}`.

- [ ] **Step 1: Confirm the real column shapes first**

Read `packages/db/src/schema/organizations.ts` and `packages/db/src/schema/users.ts` and confirm the exact column names + NOT NULL set used below. The verifier keys off `custom:org_id`/`custom:role` (not the `users` row), so `users` is for display/joins; still, set `users.id` = the Cognito `sub` from Task 8 for consistency. Adjust the SQL if columns differ.

- [ ] **Step 2: Write the seed script**

```javascript
// scripts/seed-azalee.mjs
// Run once. Reads .env.local for tokens; writes org + users + Secrets Manager ARNs.
import "dotenv/config";
import postgres from "postgres";
import {
  SecretsManagerClient, CreateSecretCommand, PutSecretValueCommand,
  ResourceExistsException,
} from "@aws-sdk/client-secrets-manager";

const ORG_ID = "00000000-0000-0000-0000-000000000001";
const sm = new SecretsManagerClient({ region: process.env.AWS_REGION || "me-south-1" });

async function putSecret(name, value) {
  try {
    const r = await sm.send(new CreateSecretCommand({ Name: name, SecretString: value }));
    return r.ARN;
  } catch (e) {
    if (e instanceof ResourceExistsException) {
      const r = await sm.send(new PutSecretValueCommand({ SecretId: name, SecretString: value }));
      return r.ARN;
    }
    throw e;
  }
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  const shopifyArn = await putSecret(`nova-os/${ORG_ID}/shopify`,
    JSON.stringify({ shop: process.env.SHOPIFY_DOMAIN, accessToken: process.env.SHOPIFY_ACCESS_TOKEN, scope: "read_orders,read_products" }));
  const metaArn = await putSecret(`nova-os/${ORG_ID}/meta`,
    JSON.stringify({ accessToken: process.env.META_ACCESS_TOKEN, tokenType: "bearer" }));
  const bostaArn = await putSecret(`nova-os/${ORG_ID}/bosta`, process.env.BOSTA_API_KEY);

  await sql`
    INSERT INTO organizations (id, name, status, shopify_domain, shopify_secret_arn, meta_secret_arn, meta_ad_account_id, bosta_secret_arn)
    VALUES (${ORG_ID}, 'Azalee', 'active', ${process.env.SHOPIFY_DOMAIN}, ${shopifyArn}, ${metaArn}, ${process.env.META_AD_ACCOUNT_ID}, ${bostaArn})
    ON CONFLICT (id) DO UPDATE SET
      status='active', shopify_domain=EXCLUDED.shopify_domain,
      shopify_secret_arn=EXCLUDED.shopify_secret_arn, meta_secret_arn=EXCLUDED.meta_secret_arn,
      meta_ad_account_id=EXCLUDED.meta_ad_account_id, bosta_secret_arn=EXCLUDED.bosta_secret_arn`;

  // One example user; repeat per teammate. `id` should equal the Cognito `sub`.
  await sql`
    INSERT INTO users (id, org_id, email, role, first_name, last_name)
    VALUES (${process.env.OWNER_SUB || crypto.randomUUID()}, ${ORG_ID}, 'owner@azalee.com', 'owner', 'Azalee', 'Owner')
    ON CONFLICT (id) DO NOTHING`;

  console.log("Seeded Azalee org + secrets:", { shopifyArn, metaArn, bostaArn });
} finally {
  await sql.end();
}
```

> The AWS SDK secrets create/put needs an IAM identity with `secretsmanager:CreateSecret`+`PutSecretValue` (broader than the runtime read-only user in Task 10 — run the seed with an admin/deploy identity).

- [ ] **Step 3: Execute the seed against Supabase**

Run (from repo root, `.env.local` present with Azalee tokens):
`DATABASE_URL="<supabase owner url>?sslmode=require" AWS_REGION=me-south-1 node scripts/seed-azalee.mjs`
Expected: prints the three ARNs.

Verify: Supabase SQL editor `select id, status, shopify_secret_arn is not null as shopify, meta_secret_arn is not null as meta, bosta_secret_arn is not null as bosta from organizations;`
Expected: one row, all three booleans `true`, `status='active'`.

- [ ] **Step 4: Commit the script**

```bash
git add scripts/seed-azalee.mjs
git commit -m "feat(scripts): one-time Azalee seed (org + users + Secrets Manager ARNs)"
```

---

## Task 10: Deploy API + sync cron to Render

**Files:**
- Create: `render.yaml`

- [ ] **Step 1: Write the Render blueprint**

```yaml
# render.yaml
services:
  - type: web
    name: nova-os-api
    runtime: node
    region: frankfurt            # closest Render region to Egypt/Supabase EU
    plan: starter
    rootDir: .
    buildCommand: pnpm install --frozen-lockfile && pnpm --filter @nova-os/api build:server
    startCommand: pnpm --filter @nova-os/api start
    healthCheckPath: /health
    envVars:
      - key: APP_ENV
        value: production
      - key: DATABASE_URL          # Supabase session pooler, nova_app role, ?sslmode=require
        sync: false
      - key: WEB_ORIGIN            # Vercel URL, set after Task 11
        sync: false
      - key: COGNITO_REGION
        value: me-south-1
      - key: COGNITO_USER_POOL_ID
        sync: false
      - key: COGNITO_CLIENT_ID
        sync: false
      - key: AWS_ACCESS_KEY_ID     # IAM user scoped to read the 3 Azalee secrets
        sync: false
      - key: AWS_SECRET_ACCESS_KEY
        sync: false
      - key: AWS_REGION
        value: me-south-1
      - key: META_ACCESS_TOKEN
        sync: false
      - key: META_AD_ACCOUNT_ID
        sync: false

  - type: cron
    name: nova-os-sync
    runtime: node
    region: frankfurt
    schedule: "*/30 * * * *"       # Bosta/Meta poll every 30 min
    buildCommand: pnpm install --frozen-lockfile && pnpm --filter @nova-os/sync-worker build
    startCommand: pnpm --filter @nova-os/sync-worker start sync
    envVars:
      - key: DATABASE_URL
        sync: false
      - key: AWS_ACCESS_KEY_ID
        sync: false
      - key: AWS_SECRET_ACCESS_KEY
        sync: false
      - key: AWS_REGION
        value: me-south-1
```

- [ ] **Step 2: Create a scoped runtime IAM user**

In AWS IAM (me-south-1), create a user whose policy allows only `secretsmanager:GetSecretValue` on `arn:aws:secretsmanager:me-south-1:*:secret:nova-os/00000000-0000-0000-0000-000000000001/*`. Use its keys for the Render `AWS_*` vars. (Least privilege: the runtime only reads secrets; the seed in Task 9 used a broader identity.)

- [ ] **Step 3: Deploy**

Push the branch; connect the repo in Render (or `render blueprint launch`). Fill every `sync:false` var in the Render dashboard (use the `nova_app` session-pooler `DATABASE_URL`).
Expected: API build succeeds; health check green.

- [ ] **Step 4: Verify the deployed API**

Run: `curl -s https://nova-os-api.onrender.com/health` → `{"status":"ok"}`
Run (expect 401 — proves prod auth is active, not the dev owner): `curl -s -o /dev/null -w "%{http_code}" https://nova-os-api.onrender.com/api/me` → `401`.

- [ ] **Step 5: Run one sync + backfill**

Trigger the cron once ("Run now" in Render), or locally:
`DATABASE_URL="<supabase nova_app url>" AWS_REGION=me-south-1 pnpm --filter @nova-os/sync-worker start sync`
Then backfill Shopify/history with the existing loader pointed at Supabase (owner URL, so it isn't RLS-filtered):
`DATABASE_URL="<supabase owner url>" node scripts/sync-all.mjs`
Verify: `select count(*) from orders;` in Supabase → non-zero.

- [ ] **Step 6: Commit the blueprint**

```bash
git add render.yaml
git commit -m "chore(infra): Render blueprint for API web service + sync cron"
```

---

## Task 11: Deploy the web dashboard to Vercel

- [ ] **Step 1: Import the project**

In Vercel, import the repo; set **Root Directory = `apps/web`**. Framework preset: Next.js. Ensure the install step runs `pnpm install` at the repo root so workspace deps resolve (Vercel detects pnpm workspaces).

- [ ] **Step 2: Set env vars (Production + Preview)**

- `NEXT_PUBLIC_API_URL = https://nova-os-api.onrender.com`
- `NEXT_PUBLIC_COGNITO_USER_POOL_ID = <pool id>`
- `NEXT_PUBLIC_COGNITO_CLIENT_ID = <app client id>`
- `NEXT_PUBLIC_COGNITO_REGION = me-south-1`

(These are inlined at build time — a rebuild is required after changing them.)

- [ ] **Step 3: Deploy + capture the URL**

Deploy. Note the production URL (e.g. `https://azalee.vercel.app`).

- [ ] **Step 4: Close the CORS loop**

Set Render's `WEB_ORIGIN` to the Vercel URL from Step 3 and redeploy the API (the env change triggers it).
Verify: browser devtools on the Vercel site show API calls succeeding (no CORS error).

- [ ] **Step 5: Commit any web config**

If a `vercel.json` or root-dir tweak was needed, commit it; otherwise nothing to commit (Vercel config lives in its dashboard).

---

## Task 12: End-to-end verification (the "done" gate)

No code — the acceptance checklist from the design's §6, run against the live stack.

- [ ] **Auth + roles:** Log in on the Vercel site as an `owner` and as a `viewer`. Confirm the owner can open finance/settings, the viewer is blocked (frontend `role-guard`), and a direct `curl` with the viewer's ID token to a write route returns `403` (backend `requireRole`).
- [ ] **Tenant scoping (real RLS path):** In Supabase, `set role nova_app;` then query `orders` with and without `set_config('app.current_org', …)`. Expected: empty without context, Azalee rows with it. Proves the prod path, not the local RLS-skipped path.
- [ ] **Data correctness:** Spot-check 3 orders, a shipment, and a P&L figure on the dashboard against Shopify/Bosta/Meta. Confirm Meta ad-spend is **non-zero** (validates the Task 4 fix).
- [ ] **Sync freshness:** Confirm the 30-min cron logs success rows in `sync_log`, and a newly created Bosta shipment appears after a run.
- [ ] **Restore drill:** Take a Supabase backup/snapshot and confirm you can restore it before relying on the instance daily.
- [ ] **Follow-up (documented, not blocking):** Shopify recurring freshness currently relies on the manual `scripts/sync-all.mjs` backfill plus any polling you schedule; wiring real Shopify webhooks → an API route is the next hardening step. Log it as an issue rather than leaving it implicit.

---

## Self-Review Notes (author)

- **Spec coverage:** compute→Render (T5, T10), frontend→Vercel (T11), DB→Supabase (T7), keep Cognito (T8) + Secrets Manager (T9), single-tenant Azalee seeded past the OAuth wizard (T9), RLS prod path verified (T7 S4, T12). ✅
- **Render dev-mode trap** (`isDev` heuristic), **prod CORS**, and the **`.env.local` disk read** — the three things that would silently break on this stack — are Tasks 1–4. ✅
- **Type consistency:** `isProd()` (T1) → T3; `corsOrigins()` (T2) → T3; `metaCreds()` (T4) → finance + product-analysis; `parseType()` (T6) → the CLI. ✅
- **Flagged before running:** exact `organizations`/`users` columns (T9 S1) and vitest presence in sync-worker (T6 S2) — confirmations, not assumptions.
