# Onboarding Backend — Identity & Secrets Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the backend genuinely enforce tenant isolation and verify real Cognito tokens: fix the RLS tenant-context setter, replace decode-only JWT parsing with signature verification, add the per-tenant Secrets Manager module, and expose `GET /api/me`.

**Architecture:** `packages/auth` gains a `jose`-based Cognito JWKS verifier (no new dependency) and its `authMiddleware` becomes a factory taking that verifier; `apps/api` wires the verifier in prod and keeps `devAuthMiddleware` locally. The tenant GUC is set via `set_config(...)` (a bind-safe function call) instead of the broken `SET LOCAL … = $1`. A secrets module wraps Secrets Manager create/put/read. `GET /api/me` returns the current user, org, and integration-connection flags. Infra gets the IAM + Cognito config to match.

**Tech Stack:** TypeScript (ESM), Hono, Drizzle + Postgres (RLS), `jose`, AWS SDK v3 (Secrets Manager), AWS CDK, Vitest, Jest (infra).

**Spec:** `docs/superpowers/specs/2026-06-30-onboarding-design.md` (§6 auth, §7 secrets, §6.4 `/api/me`, §9 RLS). Builds on Plan 1 (`2026-07-01-onboarding-foundation.md`).

**Plan scope:** Plan 2 of 4. Backend identity + secrets primitives, all locally/mock-testable — no deployed AWS required, no Shopify/Meta creds required. Cognito *user creation* (`SignUp`/`AdminUpdateUserAttributes`) + the signup/OAuth routes are **Plan 3**; the frontend auth pages + wizard are **Plan 4**.

## Global Constraints
- **ESM import convention:** local `.ts` imports use `.js` extension (e.g. `from "./verifier.js"`). Correct — do not change.
- **TypeScript `strict: true`** everywhere.
- **RLS setting is exactly** `app.current_org`, set via `set_config('app.current_org', <value>, true)` (the `true` = is_local, transaction-scoped) and read via `current_setting('app.current_org', true)::uuid`. Never `SET LOCAL app.current_org = <param>` — Postgres `SET` rejects bind parameters.
- **`AuthClaims` shape is fixed:** `{ sub: string; orgId: string; role: UserRole; email: string }` (from `packages/auth/src/types.ts`). Cognito custom claims map: `custom:org_id → orgId`, `custom:role → role`.
- **DB for integration/RLS tests:** `nova_os_test` — `postgres://postgres:nova@localhost:5432/nova_os_test` (Docker `nova-pg`, running; migrations 0000–0004 applied). Tests that touch the DB skip when `DATABASE_URL` is unset. RLS tests exercise policies as the non-superuser role `nova_test_app` (superusers bypass RLS).
- **No new runtime dependencies** for auth: `jose` (^6.2.3) is already in `packages/auth`. Secrets uses the existing `@aws-sdk/client-secrets-manager` in `apps/api`.
- **Secret naming:** per-tenant `nova-os/<orgId>/<provider>` (`provider ∈ shopify|meta|bosta`); platform `nova-os/platform/<name>`.

---

## File Structure
- `packages/db/src/rls.ts` — `setOrgContext` → `set_config` (bind-safe).
- `apps/api/src/middleware/org-context.ts` — call `setOrgContext` (single source) instead of inline broken SQL.
- `packages/db/src/__tests__/rls.test.ts` — add: helper-path isolation case + coverage-drift guard.
- `packages/auth/src/verifier.ts` (new) — `createCognitoVerifier`.
- `packages/auth/src/verifier.test.ts` (new) — verifier unit tests.
- `packages/auth/src/guards.ts` — `authMiddleware` becomes a factory taking a verifier.
- `packages/auth/src/index.ts` — export verifier; drop `extractClaims`.
- `packages/auth/src/jwt.ts` — **deleted** (decode-only; unsafe).
- `packages/auth/src/__tests__/guards.test.ts` — update for the factory.
- `apps/api/src/index.ts` — build verifier from env, pass to `authMiddleware`.
- `apps/api/src/lib/secrets.ts` (new) — Secrets Manager module.
- `apps/api/src/lib/__tests__/secrets.test.ts` (new) — mocked-SM unit tests.
- `apps/api/src/routes/me.ts` (new) + `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` — `GET /api/me`.
- `apps/api/src/routes/__tests__/me.test.ts` (new) — integration test.
- `infra/lib/api-stack.ts`, `infra/lib/auth-stack.ts`, `infra/test/stacks.test.ts` — IAM + Cognito config.

---

### Task 1: RLS hardening — bind-safe tenant context + coverage guard

**Files:**
- Modify: `packages/db/src/rls.ts`
- Modify: `apps/api/src/middleware/org-context.ts`
- Test: `packages/db/src/__tests__/rls.test.ts` (add two cases)

**Interfaces:**
- Produces: `setOrgContext(db, orgId)` emits `select set_config('app.current_org', $1, true)` (valid; no bind-in-SET error). `org-context` middleware uses it. Every `org_id` table is guaranteed FORCE-RLS + `org_isolation` by a guard test.

- [ ] **Step 1: Write the failing tests**

Append two cases inside the `d("row-level security", …)` block in `packages/db/src/__tests__/rls.test.ts` (before its closing `});`). Add these imports at the top of the file (next to the existing imports):

```ts
import { drizzle } from "drizzle-orm/postgres-js";
import { sql as rawSql } from "drizzle-orm";
import { setOrgContext } from "../rls.js";
import { users as usersTable } from "../schema/index.js";
```

(`rawSql` is drizzle's tag, used only for the `set local role` inside the drizzle transaction; the file's existing `sql` remains the postgres.js client tag.)

Cases:

```ts
  it("setOrgContext helper emits valid SQL and scopes reads to the org", async () => {
    const db = drizzle(sql);
    const rows = await db.transaction(async (tx) => {
      // The real helper — would throw if it emitted `SET LOCAL ... = $1`.
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], ORG_A);
      await tx.execute(rawSql.raw(`set local role "${APP_ROLE}"`));
      return tx.select({ orgId: usersTable.orgId }).from(usersTable);
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.orgId === ORG_A)).toBe(true);
  });

  it("every table with an org_id column has FORCE RLS + org_isolation policy", async () => {
    const orgTables = await sql`
      select table_name from information_schema.columns
      where table_schema = 'public' and column_name = 'org_id'`;
    expect(orgTables.length).toBeGreaterThan(0);
    for (const { table_name } of orgTables) {
      const [cls] = await sql`
        select relforcerowsecurity from pg_class
        where relname = ${table_name} and relnamespace = 'public'::regnamespace`;
      expect(cls?.relforcerowsecurity, `${table_name} is not FORCE RLS`).toBe(true);
      const [pol] = await sql`
        select 1 as ok from pg_policies
        where schemaname = 'public' and tablename = ${table_name} and policyname = 'org_isolation'`;
      expect(pol?.ok, `${table_name} missing org_isolation policy`).toBe(1);
    }
    const [orgCls] = await sql`
      select relforcerowsecurity from pg_class
      where relname = 'organizations' and relnamespace = 'public'::regnamespace`;
    expect(orgCls?.relforcerowsecurity, "organizations is not FORCE RLS").toBe(true);
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test -- rls`
Expected: the coverage-guard case PASSES already (RLS is applied), but the **`setOrgContext` helper case FAILS** — the current `rls.ts` emits `SET LOCAL app.current_org = $1`, which Postgres rejects (cannot use a bind parameter in `SET`), so the transaction throws.

- [ ] **Step 3: Fix `setOrgContext` (bind-safe)**

Replace the body of `packages/db/src/rls.ts`:

```ts
import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export async function setOrgContext(
  db: PostgresJsDatabase,
  orgId: string
): Promise<void> {
  // `SET LOCAL <name> = $1` is rejected by Postgres (no bind params in SET).
  // set_config(name, value, is_local=true) is the bind-safe, transaction-scoped equivalent.
  await db.execute(sql`select set_config('app.current_org', ${orgId}, true)`);
}
```

- [ ] **Step 4: Route the middleware through the helper (single source)**

In `apps/api/src/middleware/org-context.ts`, import the helper and replace the inline `SET LOCAL` call. Change the import block to add:

```ts
import { createDb, setOrgContext, type Database } from "@nova-os/db";
```

and replace the transaction body:

```ts
  } else {
    await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], claims.orgId);
      c.set("db", tx as unknown as Database);
      await next();
    });
  }
```

Remove the now-unused `import { sql } from "drizzle-orm";` if nothing else in the file uses it.

- [ ] **Step 5: Run tests to verify they pass**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test`
Expected: PASS — all RLS cases including the helper-path and coverage-guard.
Run: `pnpm --filter @nova-os/api typecheck`
Expected: PASS (org-context still type-checks).

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/rls.ts apps/api/src/middleware/org-context.ts packages/db/src/__tests__/rls.test.ts
git commit -m "fix(db,api): set tenant GUC via set_config; guard RLS coverage"
```

---

### Task 2: Cognito JWT verifier (`packages/auth`)

**Files:**
- Create: `packages/auth/src/verifier.ts`
- Test: `packages/auth/src/verifier.test.ts`

**Interfaces:**
- Produces: `createCognitoVerifier(config): VerifyToken` where `VerifyToken = (token: string) => Promise<AuthClaims>`. Verifies signature + `issuer` + `audience` (client id) + `token_use === "id"`, then maps `custom:org_id`/`custom:role`. Task 3's `authMiddleware` consumes `VerifyToken`.

- [ ] **Step 1: Write the failing test**

Create `packages/auth/src/verifier.test.ts`:

```ts
import { describe, it, expect, beforeAll } from "vitest";
import { generateKeyPair, SignJWT } from "jose";
import { createCognitoVerifier } from "./verifier.js";

const REGION = "me-south-1";
const POOL = "me-south-1_TEST123";
const CLIENT = "test-client-id";
const ISSUER = `https://cognito-idp.${REGION}.amazonaws.com/${POOL}`;

describe("createCognitoVerifier", () => {
  let keys: Awaited<ReturnType<typeof generateKeyPair>>;
  beforeAll(async () => {
    keys = await generateKeyPair("RS256");
  });

  function sign(
    claims: Record<string, unknown>,
    over: { aud?: string; iss?: string; exp?: string } = {}
  ) {
    return new SignJWT({ token_use: "id", ...claims })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject((claims.sub as string) ?? "user-sub")
      .setIssuer(over.iss ?? ISSUER)
      .setAudience(over.aud ?? CLIENT)
      .setExpirationTime(over.exp ?? "1h")
      .sign(keys.privateKey);
  }

  const verify = () =>
    createCognitoVerifier({ region: REGION, userPoolId: POOL, clientId: CLIENT, keySource: keys.publicKey });

  it("verifies a valid ID token and maps claims", async () => {
    const token = await sign({ "custom:org_id": "org-1", "custom:role": "owner", email: "a@a.com", sub: "u1" });
    expect(await verify()(token)).toEqual({ sub: "u1", orgId: "org-1", role: "owner", email: "a@a.com" });
  });

  it("defaults email to empty string when absent", async () => {
    const token = await sign({ "custom:org_id": "org-1", "custom:role": "owner", sub: "u1" });
    expect((await verify()(token)).email).toBe("");
  });

  it("rejects a wrong audience", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1" }, { aud: "other" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a wrong issuer", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1" }, { iss: "https://evil" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a bad signature (different key)", async () => {
    const other = await generateKeyPair("RS256");
    const token = await new SignJWT({ token_use: "id", "custom:org_id": "o", "custom:role": "owner" })
      .setProtectedHeader({ alg: "RS256" }).setSubject("u1").setIssuer(ISSUER).setAudience(CLIENT).setExpirationTime("1h")
      .sign(other.privateKey);
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a non-id token (token_use=access)", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1", token_use: "access" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a token missing custom:org_id", async () => {
    const token = await sign({ "custom:role": "owner", sub: "u1" });
    await expect(verify()(token)).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/auth test -- verifier`
Expected: FAIL — `./verifier.js` does not exist.

- [ ] **Step 3: Implement the verifier**

Create `packages/auth/src/verifier.ts`:

```ts
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTVerifyGetKey, KeyLike } from "jose";
import type { UserRole } from "@nova-os/shared";
import type { AuthClaims } from "./types.js";

export type VerifyToken = (token: string) => Promise<AuthClaims>;

export interface CognitoVerifierConfig {
  region: string;
  userPoolId: string;
  clientId: string;
  /** Injectable key source (tests pass a public key); defaults to the pool's remote JWKS. */
  keySource?: KeyLike | JWTVerifyGetKey;
}

export function createCognitoVerifier(config: CognitoVerifierConfig): VerifyToken {
  const issuer = `https://cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}`;
  const keySource: KeyLike | JWTVerifyGetKey =
    config.keySource ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

  return async function verify(token: string): Promise<AuthClaims> {
    const { payload } = await jwtVerify(token, keySource, {
      issuer,
      audience: config.clientId,
    });
    if (payload.token_use !== "id") {
      throw new Error("Expected an ID token (token_use=id)");
    }
    const orgId = payload["custom:org_id"];
    const role = payload["custom:role"] as UserRole | undefined;
    const sub = payload.sub;
    const email = typeof payload.email === "string" ? payload.email : "";
    if (typeof orgId !== "string" || !role || typeof sub !== "string") {
      throw new Error("Missing required claims: sub, custom:org_id, custom:role");
    }
    return { sub, orgId, role, email };
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/auth test -- verifier`
Expected: PASS (7 cases).

- [ ] **Step 5: Commit**

```bash
git add packages/auth/src/verifier.ts packages/auth/src/verifier.test.ts
git commit -m "feat(auth): jose-based Cognito ID-token verifier"
```

---

### Task 3: `authMiddleware` factory + wire into the API

**Files:**
- Modify: `packages/auth/src/guards.ts`
- Modify: `packages/auth/src/index.ts`
- Delete: `packages/auth/src/jwt.ts`
- Modify: `packages/auth/src/__tests__/guards.test.ts`
- Modify: `apps/api/src/index.ts`

**Interfaces:**
- Consumes: `VerifyToken` from Task 2.
- Produces: `authMiddleware(verify: VerifyToken): MiddlewareHandler<HonoEnv>` — verifies the `Authorization: Bearer <id_token>` header, sets `claims`, else 401. `requireRole` unchanged. `extractClaims` removed (no decode-only path remains).

- [ ] **Step 1: Update the guard tests (write the new expectations first)**

In `packages/auth/src/__tests__/guards.test.ts`, keep any existing `requireRole` tests unchanged, and add `authMiddleware` factory tests. Add at the top (merge with existing imports):

```ts
import { Hono } from "hono";
import { authMiddleware } from "../guards.js";
import type { AuthClaims } from "../types.js";
```

and add this block:

```ts
const meClaims: AuthClaims = { sub: "u1", orgId: "org-1", role: "owner", email: "a@a.com" };

function appWith(verify: (t: string) => Promise<AuthClaims>) {
  const app = new Hono();
  app.use("/p", authMiddleware(verify));
  app.get("/p", (c) => c.json({ claims: c.get("claims") }));
  return app;
}

describe("authMiddleware", () => {
  it("401 when Authorization header is missing", async () => {
    const res = await appWith(async () => meClaims).request("/p");
    expect(res.status).toBe(401);
  });

  it("401 when the verifier rejects", async () => {
    const res = await appWith(async () => {
      throw new Error("bad token");
    }).request("/p", { headers: { Authorization: "Bearer x" } });
    expect(res.status).toBe(401);
  });

  it("sets claims and calls the handler on a valid token", async () => {
    const res = await appWith(async () => meClaims).request("/p", {
      headers: { Authorization: "Bearer good" },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ claims: meClaims });
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/auth test -- guards`
Expected: FAIL — `authMiddleware` is currently a middleware value, not a factory (`authMiddleware(verify)` is not callable / type error).

- [ ] **Step 3: Convert `authMiddleware` to a factory**

In `packages/auth/src/guards.ts`, replace the top imports and the `authMiddleware` export (keep `requireRole` exactly as-is below):

```ts
import type { MiddlewareHandler } from "hono";
import { ROLE_PERMISSIONS } from "@nova-os/shared";
import type { AuthClaims } from "./types.js";
import type { VerifyToken } from "./verifier.js";

export type HonoEnv = {
  Variables: {
    claims: AuthClaims;
  };
};

export function authMiddleware(verify: VerifyToken): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader) {
      return c.json(
        { error: "Unauthorized", message: "Missing Authorization header", correlationId: crypto.randomUUID() },
        401
      );
    }
    try {
      const token = authHeader.replace(/^Bearer\s+/i, "");
      const claims = await verify(token);
      c.set("claims", claims);
      await next();
    } catch {
      return c.json(
        { error: "Unauthorized", message: "Invalid token", correlationId: crypto.randomUUID() },
        401
      );
    }
  };
}
```

- [ ] **Step 4: Update the barrel + delete the unsafe decoder**

Replace `packages/auth/src/index.ts`:

```ts
export { createCognitoVerifier, type VerifyToken, type CognitoVerifierConfig } from "./verifier.js";
export { authMiddleware, requireRole, type HonoEnv } from "./guards.js";
export type { AuthClaims } from "./types.js";
```

Delete `packages/auth/src/jwt.ts` (`git rm packages/auth/src/jwt.ts`). If any test imports it, remove that import.

- [ ] **Step 5: Run auth tests + typecheck**

Run: `pnpm --filter @nova-os/auth test && pnpm --filter @nova-os/auth typecheck`
Expected: PASS (verifier + guards).

- [ ] **Step 6: Wire the verifier into the API**

In `apps/api/src/index.ts`, change the auth import and the middleware line. Replace:

```ts
import { authMiddleware, type HonoEnv } from "@nova-os/auth";
```

with:

```ts
import { authMiddleware, createCognitoVerifier, type HonoEnv } from "@nova-os/auth";
```

and replace the auth middleware registration (`app.use("/api/*", isDev ? devAuthMiddleware : authMiddleware);`):

```ts
app.use(
  "/api/*",
  isDev
    ? devAuthMiddleware
    : authMiddleware(
        createCognitoVerifier({
          region: process.env.COGNITO_REGION!,
          userPoolId: process.env.COGNITO_USER_POOL_ID!,
          clientId: process.env.COGNITO_CLIENT_ID!,
        })
      )
);
```

(The `isDev` short-circuit means `createCognitoVerifier` — and the JWKS URL construction — only runs in production, where the env vars are present. `createRemoteJWKSet` is lazy, so no network call happens at startup.)

- [ ] **Step 7: Typecheck the API**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git rm packages/auth/src/jwt.ts
git add packages/auth/src/guards.ts packages/auth/src/index.ts packages/auth/src/__tests__/guards.test.ts apps/api/src/index.ts
git commit -m "feat(auth): verifying authMiddleware factory; wire into API; drop decode-only extractClaims"
```

---

### Task 4: Per-tenant Secrets Manager module

**Files:**
- Create: `apps/api/src/lib/secrets.ts`
- Test: `apps/api/src/lib/__tests__/secrets.test.ts`

**Interfaces:**
- Produces:
  - `putOrgSecret(orgId: string, provider: "shopify" | "meta" | "bosta", value: string): Promise<string>` — creates `nova-os/<orgId>/<provider>` (or updates if it exists), tags it `org_id`/`provider`, returns the ARN.
  - `getSecret(secretId: string): Promise<string>` — returns the `SecretString` (id may be name or ARN).
  - `getPlatformSecretJson<T>(name: string): Promise<T>` — reads `nova-os/platform/<name>` and `JSON.parse`s it.
  Plan 3's signup/OAuth handlers consume `putOrgSecret` (store token) and `getPlatformSecretJson` (app creds).

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/lib/__tests__/secrets.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const send = vi.fn();
vi.mock("@aws-sdk/client-secrets-manager", () => {
  class ResourceExistsException extends Error {
    name = "ResourceExistsException";
  }
  return {
    SecretsManagerClient: class {
      send = send;
    },
    CreateSecretCommand: class {
      constructor(public input: unknown) {}
    },
    PutSecretValueCommand: class {
      constructor(public input: unknown) {}
    },
    GetSecretValueCommand: class {
      constructor(public input: unknown) {}
    },
    ResourceExistsException,
  };
});

const ARN = "arn:aws:secretsmanager:me-south-1:123:secret:nova-os/org-1/shopify-abc";

async function load() {
  return import("../secrets.js");
}

beforeEach(() => {
  send.mockReset();
});

describe("putOrgSecret", () => {
  it("creates a new secret with the right name + tags and returns the ARN", async () => {
    send.mockResolvedValueOnce({ ARN });
    const { putOrgSecret } = await load();
    const arn = await putOrgSecret("org-1", "shopify", "token-value");
    expect(arn).toBe(ARN);
    const cmd = send.mock.calls[0][0] as { input: any };
    expect(cmd.input.Name).toBe("nova-os/org-1/shopify");
    expect(cmd.input.SecretString).toBe("token-value");
    expect(cmd.input.Tags).toEqual(
      expect.arrayContaining([
        { Key: "org_id", Value: "org-1" },
        { Key: "provider", Value: "shopify" },
      ])
    );
  });

  it("falls back to PutSecretValue when the secret already exists", async () => {
    const { ResourceExistsException } = await import("@aws-sdk/client-secrets-manager");
    send.mockRejectedValueOnce(new (ResourceExistsException as any)("exists"));
    send.mockResolvedValueOnce({ ARN });
    const { putOrgSecret } = await load();
    const arn = await putOrgSecret("org-1", "shopify", "token-value");
    expect(arn).toBe(ARN);
    const putCmd = send.mock.calls[1][0] as { input: any };
    expect(putCmd.input.SecretId).toBe("nova-os/org-1/shopify");
    expect(putCmd.input.SecretString).toBe("token-value");
  });
});

describe("getSecret / getPlatformSecretJson", () => {
  it("getSecret returns the SecretString", async () => {
    send.mockResolvedValueOnce({ SecretString: "raw-key" });
    const { getSecret } = await load();
    expect(await getSecret(ARN)).toBe("raw-key");
  });

  it("getPlatformSecretJson parses JSON by platform name", async () => {
    send.mockResolvedValueOnce({ SecretString: JSON.stringify({ clientId: "abc", clientSecret: "xyz" }) });
    const { getPlatformSecretJson } = await load();
    const v = await getPlatformSecretJson<{ clientId: string; clientSecret: string }>("shopify-app");
    expect(v).toEqual({ clientId: "abc", clientSecret: "xyz" });
    const cmd = send.mock.calls[0][0] as { input: any };
    expect(cmd.input.SecretId).toBe("nova-os/platform/shopify-app");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/api test -- secrets`
Expected: FAIL — `../secrets.js` does not exist.

- [ ] **Step 3: Implement the module**

Create `apps/api/src/lib/secrets.ts`:

```ts
import {
  SecretsManagerClient,
  CreateSecretCommand,
  PutSecretValueCommand,
  GetSecretValueCommand,
  ResourceExistsException,
} from "@aws-sdk/client-secrets-manager";

const client = new SecretsManagerClient({});

export type SecretProvider = "shopify" | "meta" | "bosta";

function orgSecretName(orgId: string, provider: SecretProvider): string {
  return `nova-os/${orgId}/${provider}`;
}

/** Create (or update if it already exists) a per-tenant secret; returns its ARN. */
export async function putOrgSecret(
  orgId: string,
  provider: SecretProvider,
  value: string
): Promise<string> {
  const Name = orgSecretName(orgId, provider);
  try {
    const res = await client.send(
      new CreateSecretCommand({
        Name,
        SecretString: value,
        Tags: [
          { Key: "org_id", Value: orgId },
          { Key: "provider", Value: provider },
        ],
      })
    );
    return res.ARN!;
  } catch (err) {
    if (err instanceof ResourceExistsException) {
      const res = await client.send(
        new PutSecretValueCommand({ SecretId: Name, SecretString: value })
      );
      return res.ARN!;
    }
    throw err;
  }
}

/** Read a secret's raw string value by name or ARN. */
export async function getSecret(secretId: string): Promise<string> {
  const res = await client.send(new GetSecretValueCommand({ SecretId: secretId }));
  if (!res.SecretString) throw new Error(`Secret ${secretId} has no string value`);
  return res.SecretString;
}

/** Read + JSON-parse a platform secret (`nova-os/platform/<name>`). */
export async function getPlatformSecretJson<T>(name: string): Promise<T> {
  const raw = await getSecret(`nova-os/platform/${name}`);
  return JSON.parse(raw) as T;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @nova-os/api test -- secrets`
Expected: PASS (5 cases).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/lib/secrets.ts apps/api/src/lib/__tests__/secrets.test.ts
git commit -m "feat(api): Secrets Manager module for per-tenant + platform secrets"
```

---

### Task 5: `GET /api/me`

**Files:**
- Create: `apps/api/src/routes/me.ts`
- Modify: `apps/api/src/routes/index.ts`
- Modify: `apps/api/src/index.ts`
- Test: `apps/api/src/routes/__tests__/me.test.ts`

**Interfaces:**
- Produces: `GET /api/me` → `{ user: { firstName, lastName, email, role }, org: { id, name, status }, integrations: { shopify: boolean, meta: boolean, bosta: boolean } }`. Available to any authenticated user (no `requireRole`). Plan 4's frontend uses it for wizard gating.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/routes/__tests__/me.test.ts`. It mounts the route on a small Hono app with a stub middleware that injects `claims` + a tenant-scoped `db` (transaction with `set_config`) against `nova_os_test`, seeded as superuser:

```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Hono } from "hono";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import meRoutes from "../me.js";

const DATABASE_URL = process.env.DATABASE_URL;
const d = DATABASE_URL ? describe : describe.skip;

d("GET /api/me", () => {
  const client = postgres(DATABASE_URL!, { max: 1 });
  const ORG = "33333333-3333-3333-3333-333333333333";
  const SUB = "cognito-sub-me";

  beforeAll(async () => {
    await client`insert into organizations (id, name, status, shopify_secret_arn)
      values (${ORG}, 'Me Co', 'onboarding', 'arn:shopify') on conflict (id) do nothing`;
    await client`insert into users (org_id, cognito_sub, email, first_name, last_name, role)
      values (${ORG}, ${SUB}, 'me@me.com', 'Me', 'User', 'owner') on conflict (cognito_sub) do nothing`;
  });

  afterAll(async () => {
    await client`delete from users where org_id = ${ORG}`;
    await client`delete from organizations where id = ${ORG}`;
    await client.end();
  });

  function app() {
    const a = new Hono();
    // Stub the auth+org-context middleware: set claims + a tenant-scoped db.
    a.use("/api/me", async (c, next) => {
      const db = drizzle(client);
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.current_org', ${ORG}, true)`);
        c.set("claims", { sub: SUB, orgId: ORG, role: "owner", email: "me@me.com" });
        c.set("db", tx);
        await next();
      });
    });
    a.route("/api/me", meRoutes);
    return a;
  }

  it("returns the user, org, and integration flags", async () => {
    const res = await app().request("/api/me");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { firstName: "Me", lastName: "User", email: "me@me.com", role: "owner" },
      org: { id: ORG, name: "Me Co", status: "onboarding" },
      integrations: { shopify: true, meta: false, bosta: false },
    });
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- me`
Expected: FAIL — `../me.js` does not exist.

- [ ] **Step 3: Implement the route**

Create `apps/api/src/routes/me.ts`:

```ts
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const [org] = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      status: organizations.status,
      shopifySecretArn: organizations.shopifySecretArn,
      metaSecretArn: organizations.metaSecretArn,
      bostaSecretArn: organizations.bostaSecretArn,
    })
    .from(organizations)
    .where(eq(organizations.id, claims.orgId))
    .limit(1);

  const [user] = await db
    .select({
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.cognitoSub, claims.sub))
    .limit(1);

  if (!org || !user) {
    return c.json(
      { error: "Not Found", message: "User or org not found", correlationId: crypto.randomUUID() },
      404
    );
  }

  return c.json({
    user,
    org: { id: org.id, name: org.name, status: org.status },
    integrations: {
      shopify: !!org.shopifySecretArn,
      meta: !!org.metaSecretArn,
      bosta: !!org.bostaSecretArn,
    },
  });
});

export default app;
```

- [ ] **Step 4: Mount the route**

In `apps/api/src/routes/index.ts`, add:

```ts
export { default as meRoutes } from "./me.js";
```

In `apps/api/src/index.ts`, add `meRoutes` to the import list from `./routes/index.js`, and mount it with the others:

```ts
app.route("/api/me", meRoutes);
```

- [ ] **Step 5: Run to verify it passes**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- me`
Expected: PASS.
Run: `pnpm --filter @nova-os/api typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/me.ts apps/api/src/routes/index.ts apps/api/src/index.ts apps/api/src/routes/__tests__/me.test.ts
git commit -m "feat(api): GET /api/me (user, org, integration flags)"
```

---

### Task 6: Infra — IAM + Cognito config

**Files:**
- Modify: `infra/lib/api-stack.ts`
- Modify: `infra/lib/auth-stack.ts`
- Test: `infra/test/stacks.test.ts`

**Interfaces:**
- Produces: the API Lambda role can `CreateSecret`/`PutSecretValue`/`TagResource` on `nova-os/*` and read platform secrets; the Lambda gets `COGNITO_REGION`/`COGNITO_USER_POOL_ID`/`COGNITO_CLIENT_ID` env; the Cognito pool allows self-signup with verified email; the web client cannot write `custom:org_id`/`custom:role`.

- [ ] **Step 1: Write the failing infra tests**

Add to `infra/test/stacks.test.ts` (follow the existing `Template.fromStack` style; import `Match` from `aws-cdk-lib/assertions` if not already imported):

```ts
it("AuthStack enables self-signup with email auto-verify", () => {
  const app = new cdk.App();
  const stack = new AuthStack(app, "TestAuth", { env: { account: "123", region: "me-south-1" } });
  const t = Template.fromStack(stack);
  t.hasResourceProperties("AWS::Cognito::UserPool", {
    AdminCreateUserConfig: { AllowAdminCreateUserOnly: false },
    AutoVerifiedAttributes: ["email"],
  });
});

it("ApiStack grants Secrets Manager write on nova-os/* secrets", () => {
  const t = apiTemplate(); // synthesize ApiStack (see helper note below)
  t.hasResourceProperties("AWS::IAM::Policy", {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Action: Match.arrayWith(["secretsmanager:CreateSecret", "secretsmanager:PutSecretValue"]),
        }),
      ]),
    },
  });
});
```

> If `stacks.test.ts` has no `apiTemplate()` helper, add one that synthesizes `ApiStack` with stub props mirroring `bin/nova-os.ts` (vpc, database, rdsProxy, bucket, userPool, userPoolClient). Reuse the network/data/auth stacks from the same synthesized `App`, exactly as `bin/nova-os.ts` wires them.

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter infra test`
Expected: FAIL — self-signup is currently disabled and the CreateSecret/PutSecretValue actions aren't granted.

- [ ] **Step 3: Update `auth-stack.ts`**

In `infra/lib/auth-stack.ts`, change the `UserPool` props: set `selfSignUpEnabled: true` and add `autoVerify: { email: true }` (keep the rest of the pool config as-is). Then replace the `addClient("WebClient", …)` call so the client can READ but not WRITE the custom attributes:

```ts
const clientReadAttributes = new cognito.ClientAttributes()
  .withStandardAttributes({ email: true, givenName: true, familyName: true, emailVerified: true })
  .withCustomAttributes("org_id", "role");
const clientWriteAttributes = new cognito.ClientAttributes()
  .withStandardAttributes({ email: true, givenName: true, familyName: true });

this.userPoolClient = this.userPool.addClient("WebClient", {
  authFlows: { userSrp: true },
  idTokenValidity: cdk.Duration.hours(1),
  refreshTokenValidity: cdk.Duration.days(30),
  readAttributes: clientReadAttributes,
  writeAttributes: clientWriteAttributes,
});
```

- [ ] **Step 4: Update `api-stack.ts`**

In `infra/lib/api-stack.ts`:

(a) Add the Cognito env vars to the API Lambda's `environment` map (thread `userPool`/`userPoolClient` through the stack's props if not already present — the `auth` stack exposes both; pass them from `bin/nova-os.ts`):

```ts
COGNITO_REGION: this.region,
COGNITO_USER_POOL_ID: props.userPool.userPoolId,
COGNITO_CLIENT_ID: props.userPoolClient.userPoolClientId,
```

(b) Widen the Secrets Manager IAM statement. Find the existing statement granting `secretsmanager:GetSecretValue` and replace its `actions` with:

```ts
actions: [
  "secretsmanager:GetSecretValue",
  "secretsmanager:CreateSecret",
  "secretsmanager:PutSecretValue",
  "secretsmanager:TagResource",
],
resources: ["arn:aws:secretsmanager:*:*:secret:nova-os/*"],
```

> If the props interface lacks `userPoolClient`, add `userPoolClient: cognito.IUserPoolClient` (and keep `userPool`), then update the `new ApiStack(...)` call in `bin/nova-os.ts` to pass `userPoolClient: auth.userPoolClient`.

- [ ] **Step 5: Run infra tests + synth**

Run: `pnpm --filter infra test`
Expected: PASS.
Run: `pnpm --filter infra run synth`
Expected: synthesizes without error.

- [ ] **Step 6: Commit**

```bash
git add infra/lib/auth-stack.ts infra/lib/api-stack.ts infra/bin/nova-os.ts infra/test/stacks.test.ts
git commit -m "feat(infra): self-signup + write-attr lockdown; secrets write IAM + Cognito env"
```

---

## Post-Plan Verification
- [ ] `pnpm --filter @nova-os/auth test` — verifier + guards green.
- [ ] `DATABASE_URL=…/nova_os_test pnpm --filter @nova-os/db test` — RLS incl. helper-path + coverage guard green.
- [ ] `DATABASE_URL=…/nova_os_test pnpm --filter @nova-os/api test` — secrets + `/api/me` green.
- [ ] `pnpm --filter infra test` — infra assertions green.
- [ ] `pnpm typecheck` across the workspace.

## Self-Review (against spec §6, §7, §9)
- **§9 RLS follow-ups:** GUC setter fixed to `set_config` ✓ (Task 1); coverage-drift guard ✓ (Task 1). Middleware routed through the single tested helper ✓.
- **§6 auth:** signature verification via `jose`/JWKS replaces decode-only `extractClaims` ✓ (Tasks 2–3); `token_use=id` + `aud` + `iss` enforced ✓; dev path preserved ✓; `custom:org_id`/`custom:role` mapping ✓.
- **§6.1 write-attr lockdown + self-signup** ✓ (Task 6) — closes the org-id spoofing vector.
- **§7 secrets:** per-tenant `nova-os/<orgId>/<provider>` create/update + tags + platform reader ✓ (Task 4); IAM widened ✓ (Task 6).
- **§6.4 `/api/me`** ✓ (Task 5).
- **No placeholders**; all code shown. Names consistent (`putOrgSecret`, `getPlatformSecretJson`, `createCognitoVerifier`, `VerifyToken`, `setOrgContext`).
- **Deferred to Plan 3** (correctly out of scope here): Cognito `SignUp`/`AdminUpdateUserAttributes`, the `cognito-idp` SDK + admin IAM, and the signup/OAuth routes that *call* `putOrgSecret`.

## Roadmap — remaining onboarding plans
- **Plan 3 — Signup + onboarding backend:** `POST /api/signup` (+`/confirm`) org+owner provisioning (Cognito SignUp + AdminUpdateUserAttributes + rollback); Shopify OAuth install/callback (signed state, HMAC, token exchange, `nova-os/platform/shopify-app` creds, `SHOPIFY_CLIENT_ID/SECRET/REDIRECT_URL`), unique `shopify_domain` index, webhook registration + webhook→org mapping; Meta OAuth; Bosta key validate+store; `PATCH /api/onboarding/complete`.
- **Plan 4 — Frontend:** real Cognito auth (signup/verify/login) replacing mocked `useAuth`; resumable onboarding stepper wizard; dashboard gating on `org.status` via `/api/me`.
