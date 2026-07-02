# Onboarding Signup & Provisioning Backend — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a business owner self-serve sign up — one backend call creates the tenant `organization` (status `onboarding`) **and** the Cognito `owner` user with `custom:org_id` baked in, so the very first login token is already tenant-scoped — then confirm their email, all with all-or-nothing rollback.

**Architecture:** A new **unauthenticated** `POST /api/signup` orchestrates: insert org → Cognito `SignUp` → `AdminUpdateUserAttributes`/`AdminAddUserToGroup` (backend sets `org_id`/`role`, never the client) → insert the `users` row inside an RLS-bootstrap transaction. Because signup and the (Plan 4) OAuth callbacks carry no `Authorization` header, a small **public-path bypass** makes the auth + org-context middleware skip them; the signup handler manages its own transaction and `setOrgContext` for the users insert. Cognito admin calls live behind a thin `cognito-admin` module so the integration test can mock them.

**Tech Stack:** Hono on Lambda, Drizzle over Postgres (Aurora), `@aws-sdk/client-cognito-identity-provider` (new dep), Zod (`@nova-os/shared`), Vitest, AWS CDK (infra IAM). ESM everywhere.

## Global Constraints

- **ESM `.js` import extensions** in all `.ts` source (`import { x } from "./y.js"`). Correct — never "fix" to extensionless.
- **TypeScript `strict: true`.** No `any` unless matching an existing deliberate pattern.
- **Money is strings** (not relevant here, but the rule holds repo-wide).
- **Tenant isolation is part of "done":** inserts pass `orgId` explicitly; the users insert runs with `app.current_org` set; org creation relies on the existing permissive `org_insert` policy (`WITH CHECK (true)`) added in the foundation plan.
- **Backend is the only writer of `custom:org_id` / `custom:role`.** The Cognito web client cannot write them (locked down in Plan 2, `infra/lib/auth-stack.ts`). Signup sets them via **admin** APIs only.
- **Cognito username = the user's email** (pool uses `signInAliases: { email: true }`): pass `email` as `Username` to `SignUp` and to every `Admin*` call; store the returned `UserSub` as `users.cognitoSub`.
- **New org status is `onboarding`** — the column default is `active`, so signup must pass `status: "onboarding"` explicitly. (`sync-worker` only processes `active`, so onboarding orgs never sync prematurely.)
- **Test DB:** `nova_os_test` (`postgres://postgres:nova@localhost:5432/nova_os_test`), migrations `0000–0004` applied (schema + RLS). Never touch the dev DB `nova_os`.
- **Cognito is always mocked in tests** — no live pool. Mock the `cognito-admin` module (integration test) or the SDK (unit test).

---

## File Structure

| File | Responsibility |
|---|---|
| `apps/api/src/middleware/public-paths.ts` (new) | `isPublicPath(path)` predicate — the single source of truth for which `/api/*` routes skip auth + org-context (signup + the two OAuth callbacks). |
| `apps/api/src/index.ts` (modify) | Wrap the auth guard so it skips public paths. |
| `apps/api/src/middleware/org-context.ts` (modify) | For public paths, attach the base (non-tx, no-context) db and continue. |
| `apps/api/src/lib/cognito-admin.ts` (new) | Thin wrappers over the Cognito IdP SDK: `signUp`, `confirmSignUp`, `adminSetOrgAttributes`, `adminAddToGroup`, `adminDeleteUser`. Mockable seam. |
| `packages/shared/src/schemas/auth.ts` (new) | `signupSchema`, `confirmSignupSchema` Zod schemas (reused by the Plan 5 frontend). |
| `apps/api/src/routes/signup.ts` (new) | `POST /` + `POST /confirm`: the orchestration + rollback. |
| `apps/api/src/routes/index.ts` + `apps/api/src/index.ts` (modify) | Export + mount `signupRoutes` at `/api/signup`. |
| `infra/lib/api-stack.ts` + `infra/test/stacks.test.ts` (modify) | IAM: `cognito-idp` admin actions on the user-pool ARN. |

---

### Task 1: Public-path bypass for unauthenticated endpoints

Signup and the (future) OAuth callbacks have no `Authorization` header. Today `app.use("/api/*", authGuard)` would 401 them, and `orgContextMiddleware`'s prod branch would call `setOrgContext(claims.orgId)` with `claims` undefined. This task introduces one predicate and wires **both** middlewares to skip it, still handing public-path handlers a usable (base, non-tenant-scoped) db.

**Files:**
- Create: `apps/api/src/middleware/public-paths.ts`
- Create: `apps/api/src/middleware/__tests__/public-paths.test.ts`
- Modify: `apps/api/src/index.ts` (the `app.use("/api/*", …)` auth line)
- Modify: `apps/api/src/middleware/org-context.ts` (prepend a public-path branch)

**Interfaces:**
- Produces: `isPublicPath(path: string): boolean` — `true` for exactly `/api/signup`, `/api/signup/confirm`, and any path starting with `/api/integrations/shopify/callback` or `/api/integrations/meta/callback`. Consumed by `index.ts` (auth) and `org-context.ts`, and later by Plan 4's callbacks.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/middleware/__tests__/public-paths.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { isPublicPath } from "../public-paths.js";

describe("isPublicPath", () => {
  it("treats signup + confirm as public", () => {
    expect(isPublicPath("/api/signup")).toBe(true);
    expect(isPublicPath("/api/signup/confirm")).toBe(true);
  });

  it("treats the OAuth callbacks as public", () => {
    expect(isPublicPath("/api/integrations/shopify/callback")).toBe(true);
    expect(isPublicPath("/api/integrations/meta/callback")).toBe(true);
    expect(isPublicPath("/api/integrations/meta/callback?code=abc&state=xyz")).toBe(true);
  });

  it("treats authenticated + connect-initiator routes as private", () => {
    expect(isPublicPath("/api/orders")).toBe(false);
    expect(isPublicPath("/api/me")).toBe(false);
    expect(isPublicPath("/api/integrations/shopify/install")).toBe(false);
    expect(isPublicPath("/api/signups")).toBe(false); // no accidental prefix match
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api test -- public-paths`
Expected: FAIL — `Cannot find module '../public-paths.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/api/src/middleware/public-paths.ts`:

```ts
/**
 * Paths under /api/* that must skip auth + org-context because they arrive
 * without our Authorization header: unauthenticated signup, and the OAuth
 * callbacks (which authenticate via a signed `state` param instead, set up in
 * the connect-flows plan). Exact-match the signup routes; prefix-match the
 * callbacks so query strings still count.
 */
const EXACT = new Set(["/api/signup", "/api/signup/confirm"]);
const PREFIXES = [
  "/api/integrations/shopify/callback",
  "/api/integrations/meta/callback",
];

export function isPublicPath(path: string): boolean {
  if (EXACT.has(path)) return true;
  return PREFIXES.some((p) => path === p || path.startsWith(`${p}?`) || path.startsWith(`${p}/`));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api test -- public-paths`
Expected: PASS (3 tests).

- [ ] **Step 5: Wire the auth guard to skip public paths**

In `apps/api/src/index.ts`, add the import and replace the current `app.use("/api/*", isDev ? devAuthMiddleware : authMiddleware(...))` block. Keep the exact verifier config from Plan 2.

```ts
import { isPublicPath } from "./middleware/public-paths.js";

// …

const authGuard = isDev
  ? devAuthMiddleware
  : authMiddleware(
      createCognitoVerifier({
        region: process.env.COGNITO_REGION!,
        userPoolId: process.env.COGNITO_USER_POOL_ID!,
        clientId: process.env.COGNITO_CLIENT_ID!,
      })
    );

app.use("/api/*", async (c, next) =>
  isPublicPath(c.req.path) ? next() : authGuard(c, next)
);
```

- [ ] **Step 6: Wire org-context to skip public paths (but still provide a db)**

In `apps/api/src/middleware/org-context.ts`, add the import and prepend a branch at the top of the handler, **before** the `isDev` check:

```ts
import { isPublicPath } from "./public-paths.js";

// inside orgContextMiddleware, first lines after `const db = getDb();`:
  if (isPublicPath(c.req.path)) {
    c.set("db", db); // base handle, no tenant context — handler manages its own tx
    return next();
  }
```

(The existing `claims`, `isDev`, and prod-transaction logic stays unchanged below this branch.)

- [ ] **Step 7: Typecheck + full api suite**

Run: `pnpm --filter @nova-os/api typecheck && pnpm --filter @nova-os/api test -- public-paths`
Expected: typecheck clean; public-paths tests PASS. (No route exercises the bypass yet — Task 4 does.)

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/middleware/public-paths.ts apps/api/src/middleware/__tests__/public-paths.test.ts apps/api/src/index.ts apps/api/src/middleware/org-context.ts
git commit -m "feat(api): public-path bypass for unauthenticated signup + OAuth callbacks"
```

---

### Task 2: Cognito admin module

A thin, mockable wrapper over `@aws-sdk/client-cognito-identity-provider`. `signUp`/`confirmSignUp` use the **web client id** (public, no secret). The `Admin*` calls use the **user-pool id** and require IAM (Task 5). All keyed by the email-as-username convention.

**Files:**
- Modify: `apps/api/package.json` (add `@aws-sdk/client-cognito-identity-provider`)
- Create: `apps/api/src/lib/cognito-admin.ts`
- Create: `apps/api/src/lib/__tests__/cognito-admin.test.ts`

**Interfaces:**
- Consumes: env `COGNITO_CLIENT_ID`, `COGNITO_USER_POOL_ID`, `COGNITO_REGION` (already provisioned on the API Lambda by Plan 2).
- Produces:
  - `signUp(email: string, password: string, firstName: string, lastName: string): Promise<{ sub: string }>`
  - `confirmSignUp(email: string, code: string): Promise<void>`
  - `adminSetOrgAttributes(email: string, orgId: string, role: string): Promise<void>`
  - `adminAddToGroup(email: string, group: string): Promise<void>`
  - `adminDeleteUser(email: string): Promise<void>`
  - Re-export `UsernameExistsException` from the SDK (so callers can `instanceof`-narrow for 409).

- [ ] **Step 1: Add the dependency**

Run: `pnpm --filter @nova-os/api add @aws-sdk/client-cognito-identity-provider@^3.800.0`
Expected: added to `apps/api/package.json` dependencies; lockfile updated.

- [ ] **Step 2: Write the failing test**

Create `apps/api/src/lib/__tests__/cognito-admin.test.ts`. Mirror the SDK-mock shape used in `secrets.test.ts` (shared `send` spy + dynamic import). A fake `UsernameExistsException` class is defined so callers can `instanceof` it.

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const send = vi.fn();

vi.mock("@aws-sdk/client-cognito-identity-provider", () => {
  class UsernameExistsException extends Error {}
  return {
    CognitoIdentityProviderClient: vi.fn(() => ({ send })),
    SignUpCommand: vi.fn((input) => ({ __type: "SignUp", input })),
    ConfirmSignUpCommand: vi.fn((input) => ({ __type: "ConfirmSignUp", input })),
    AdminUpdateUserAttributesCommand: vi.fn((input) => ({ __type: "AdminUpdate", input })),
    AdminAddUserToGroupCommand: vi.fn((input) => ({ __type: "AdminAddGroup", input })),
    AdminDeleteUserCommand: vi.fn((input) => ({ __type: "AdminDelete", input })),
    UsernameExistsException,
  };
});

async function load() {
  process.env.COGNITO_CLIENT_ID = "client-abc";
  process.env.COGNITO_USER_POOL_ID = "pool-xyz";
  process.env.COGNITO_REGION = "me-south-1";
  return import("../cognito-admin.js");
}

beforeEach(() => send.mockReset());

describe("cognito-admin", () => {
  it("signUp passes client id, email username, and name attributes; returns sub", async () => {
    send.mockResolvedValueOnce({ UserSub: "sub-123" });
    const { signUp } = await load();
    const res = await signUp("owner@x.com", "Pw!12345", "Ada", "Lovelace");
    expect(res).toEqual({ sub: "sub-123" });
    const cmd = send.mock.calls[0][0];
    expect(cmd.__type).toBe("SignUp");
    expect(cmd.input.ClientId).toBe("client-abc");
    expect(cmd.input.Username).toBe("owner@x.com");
    expect(cmd.input.Password).toBe("Pw!12345");
    expect(cmd.input.UserAttributes).toEqual(
      expect.arrayContaining([
        { Name: "email", Value: "owner@x.com" },
        { Name: "given_name", Value: "Ada" },
        { Name: "family_name", Value: "Lovelace" },
      ])
    );
  });

  it("adminSetOrgAttributes writes custom:org_id + custom:role on the pool", async () => {
    send.mockResolvedValueOnce({});
    const { adminSetOrgAttributes } = await load();
    await adminSetOrgAttributes("owner@x.com", "org-1", "owner");
    const cmd = send.mock.calls[0][0];
    expect(cmd.__type).toBe("AdminUpdate");
    expect(cmd.input.UserPoolId).toBe("pool-xyz");
    expect(cmd.input.Username).toBe("owner@x.com");
    expect(cmd.input.UserAttributes).toEqual(
      expect.arrayContaining([
        { Name: "custom:org_id", Value: "org-1" },
        { Name: "custom:role", Value: "owner" },
      ])
    );
  });

  it("adminAddToGroup + adminDeleteUser target the pool by email username", async () => {
    send.mockResolvedValue({});
    const { adminAddToGroup, adminDeleteUser } = await load();
    await adminAddToGroup("owner@x.com", "owner");
    await adminDeleteUser("owner@x.com");
    expect(send.mock.calls[0][0].input).toMatchObject({ UserPoolId: "pool-xyz", Username: "owner@x.com", GroupName: "owner" });
    expect(send.mock.calls[1][0].input).toMatchObject({ UserPoolId: "pool-xyz", Username: "owner@x.com" });
  });

  it("confirmSignUp passes client id, email, and code", async () => {
    send.mockResolvedValueOnce({});
    const { confirmSignUp } = await load();
    await confirmSignUp("owner@x.com", "123456");
    expect(send.mock.calls[0][0].input).toMatchObject({ ClientId: "client-abc", Username: "owner@x.com", ConfirmationCode: "123456" });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api test -- cognito-admin`
Expected: FAIL — `Cannot find module '../cognito-admin.js'`.

- [ ] **Step 4: Write minimal implementation**

Create `apps/api/src/lib/cognito-admin.ts`:

```ts
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  AdminUpdateUserAttributesCommand,
  AdminAddUserToGroupCommand,
  AdminDeleteUserCommand,
  UsernameExistsException,
} from "@aws-sdk/client-cognito-identity-provider";

export { UsernameExistsException };

const client = new CognitoIdentityProviderClient({ region: process.env.COGNITO_REGION });

const clientId = () => process.env.COGNITO_CLIENT_ID!;
const poolId = () => process.env.COGNITO_USER_POOL_ID!;

/** Public self-signup (web client, no secret). Returns the new user's sub. */
export async function signUp(
  email: string,
  password: string,
  firstName: string,
  lastName: string
): Promise<{ sub: string }> {
  const res = await client.send(
    new SignUpCommand({
      ClientId: clientId(),
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "given_name", Value: firstName },
        { Name: "family_name", Value: lastName },
      ],
    })
  );
  return { sub: res.UserSub! };
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  await client.send(
    new ConfirmSignUpCommand({ ClientId: clientId(), Username: email, ConfirmationCode: code })
  );
}

/** Backend-only: set the tenant + role custom claims the web client cannot write. */
export async function adminSetOrgAttributes(email: string, orgId: string, role: string): Promise<void> {
  await client.send(
    new AdminUpdateUserAttributesCommand({
      UserPoolId: poolId(),
      Username: email,
      UserAttributes: [
        { Name: "custom:org_id", Value: orgId },
        { Name: "custom:role", Value: role },
      ],
    })
  );
}

export async function adminAddToGroup(email: string, group: string): Promise<void> {
  await client.send(
    new AdminAddUserToGroupCommand({ UserPoolId: poolId(), Username: email, GroupName: group })
  );
}

/** Rollback helper — remove a half-provisioned user. */
export async function adminDeleteUser(email: string): Promise<void> {
  await client.send(new AdminDeleteUserCommand({ UserPoolId: poolId(), Username: email }));
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @nova-os/api test -- cognito-admin`
Expected: PASS (4 tests).

- [ ] **Step 6: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/package.json apps/api/src/lib/cognito-admin.ts apps/api/src/lib/__tests__/cognito-admin.test.ts
git add pnpm-lock.yaml  # repo-root lockfile
git commit -m "feat(api): cognito-admin module (signup/confirm + admin attrs/group/delete)"
```

---

### Task 3: Signup Zod schemas in `@nova-os/shared`

Shared validation for the signup + confirm bodies. Lives in `@nova-os/shared` so the Plan 5 frontend mirrors the exact rules.

**Files:**
- Create: `packages/shared/src/schemas/auth.ts`
- Modify: `packages/shared/src/schemas/index.ts` (re-export)
- Create: `packages/shared/src/schemas/__tests__/auth.test.ts` (create `__tests__` dir if absent)

**Interfaces:**
- Produces: `signupSchema` → `{ firstName, lastName, company, email, password }`; `confirmSignupSchema` → `{ email, code }`. Both exported from `@nova-os/shared`. Consumed by `routes/signup.ts` (Task 4).

- [ ] **Step 1: Write the failing test**

Create `packages/shared/src/schemas/__tests__/auth.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { signupSchema, confirmSignupSchema } from "../auth.js";

describe("signupSchema", () => {
  it("accepts a valid payload", () => {
    const r = signupSchema.safeParse({
      firstName: "Ada", lastName: "Lovelace", company: "Azalee",
      email: "owner@azalee.com", password: "Str0ng!pass",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a short password and a bad email", () => {
    expect(signupSchema.safeParse({ firstName: "A", lastName: "B", company: "C", email: "nope", password: "x" }).success).toBe(false);
  });

  it("rejects blank names/company", () => {
    expect(signupSchema.safeParse({ firstName: "", lastName: "B", company: "C", email: "a@b.com", password: "Str0ng!pass" }).success).toBe(false);
  });
});

describe("confirmSignupSchema", () => {
  it("accepts a 6-digit code with email", () => {
    expect(confirmSignupSchema.safeParse({ email: "a@b.com", code: "123456" }).success).toBe(true);
  });
  it("rejects a non-6-digit code", () => {
    expect(confirmSignupSchema.safeParse({ email: "a@b.com", code: "12" }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/shared test -- auth`
Expected: FAIL — `Cannot find module '../auth.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `packages/shared/src/schemas/auth.ts`:

```ts
import { z } from "zod";

export const signupSchema = z.object({
  firstName: z.string().trim().min(1).max(255),
  lastName: z.string().trim().min(1).max(255),
  company: z.string().trim().min(1).max(255),
  email: z.string().trim().email().max(255),
  // Cognito default policy: >=8 chars, upper+lower+number+symbol. Enforce length here;
  // Cognito is the source of truth for complexity and returns InvalidPasswordException.
  password: z.string().min(8).max(256),
});

export const confirmSignupSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().regex(/^\d{6}$/, "code must be 6 digits"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type ConfirmSignupInput = z.infer<typeof confirmSignupSchema>;
```

Add to `packages/shared/src/schemas/index.ts` (follow the existing re-export style in that file):

```ts
export * from "./auth.js";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/shared test -- auth`
Expected: PASS (5 tests).

- [ ] **Step 5: Build shared (apps resolve it from dist) + typecheck + commit**

Run: `pnpm --filter @nova-os/shared build && pnpm --filter @nova-os/shared typecheck`
Expected: clean. (Building refreshes the gitignored `dist/` so Task 4's `apps/api` import of `@nova-os/shared` resolves the new schema — same stale-dist gotcha that bit earlier tasks.)

```bash
git add packages/shared/src/schemas/auth.ts packages/shared/src/schemas/index.ts packages/shared/src/schemas/__tests__/auth.test.ts
git commit -m "feat(shared): signup + confirm Zod schemas"
```

---

### Task 4: Signup API — `POST /api/signup` + `POST /api/signup/confirm`

The orchestration. Unauthenticated (Task 1 bypass). Creates org + Cognito user + `users` row with all-or-nothing rollback, so the first login token already carries `custom:org_id`.

**Files:**
- Create: `apps/api/src/routes/signup.ts`
- Modify: `apps/api/src/routes/index.ts` (barrel export `signupRoutes`)
- Modify: `apps/api/src/index.ts` (mount `app.route("/api/signup", signupRoutes)`)
- Create: `apps/api/src/routes/__tests__/signup.test.ts`

**Interfaces:**
- Consumes: `signupSchema`/`confirmSignupSchema` (`@nova-os/shared`); `signUp`/`confirmSignUp`/`adminSetOrgAttributes`/`adminAddToGroup`/`adminDeleteUser`/`UsernameExistsException` (`../lib/cognito-admin.js`); `organizations`/`users`/`setOrgContext` (`@nova-os/db`); the base `db` from `c.get("db")` (public-path branch, Task 1).
- Produces: `POST /api/signup` → `201 { orgId, email }` (or `409 { error: "conflict" }` on duplicate email); `POST /api/signup/confirm` → `200 { confirmed: true }` (or `400` on bad/expired code).

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/routes/__tests__/signup.test.ts`. Mocks the `cognito-admin` module; uses the real `nova_os_test` DB to assert the org/user rows and rollback. (Mirror the DB wiring in `me.test.ts`: build a base `db` via `createDb(process.env.DATABASE_URL)`, mount the route with a middleware that sets `c.set("db", db)` — signup manages its own tx internally.)

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, users, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const admin = {
  signUp: vi.fn(),
  confirmSignUp: vi.fn(),
  adminSetOrgAttributes: vi.fn(),
  adminAddToGroup: vi.fn(),
  adminDeleteUser: vi.fn(),
};
class UsernameExistsException extends Error {}
vi.mock("../../lib/cognito-admin.js", () => ({ ...admin, UsernameExistsException }));

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);

async function makeApp() {
  const { default: signupRoutes } = await import("../signup.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); await next(); });
  app.route("/api/signup", signupRoutes);
  return app;
}

const EMAIL = "signup-test@example.com";

async function cleanup() {
  // delete under a tenant context so RLS DELETE policies permit it
  const rows = await db.select().from(organizations).where(eq(organizations.name, "SignupTest Co"));
  for (const org of rows) {
    await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], org.id);
      await tx.delete(users).where(eq(users.orgId, org.id));
      await tx.delete(organizations).where(eq(organizations.id, org.id));
    });
  }
}

beforeEach(() => { for (const f of Object.values(admin)) f.mockReset(); });
afterEach(cleanup);

describe("POST /api/signup", () => {
  it("creates org(onboarding) + owner user and sets custom claims", async () => {
    admin.signUp.mockResolvedValueOnce({ sub: "sub-signup-1" });
    admin.adminSetOrgAttributes.mockResolvedValueOnce(undefined);
    admin.adminAddToGroup.mockResolvedValueOnce(undefined);

    const app = await makeApp();
    const res = await app.request("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Ada", lastName: "Lovelace", company: "SignupTest Co", email: EMAIL, password: "Str0ng!pass" }),
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.orgId).toBeTruthy();

    const [org] = await db.select().from(organizations).where(eq(organizations.id, body.orgId));
    expect(org.status).toBe("onboarding");
    expect(org.name).toBe("SignupTest Co");

    expect(admin.adminSetOrgAttributes).toHaveBeenCalledWith(EMAIL, body.orgId, "owner");
    expect(admin.adminAddToGroup).toHaveBeenCalledWith(EMAIL, "owner");

    const [u] = await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], body.orgId);
      return tx.select().from(users).where(eq(users.orgId, body.orgId));
    });
    expect(u.cognitoSub).toBe("sub-signup-1");
    expect(u.role).toBe("owner");
  });

  it("rolls back the org and returns 409 on duplicate email", async () => {
    admin.signUp.mockRejectedValueOnce(new UsernameExistsException("exists"));

    const app = await makeApp();
    const res = await app.request("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Ada", lastName: "Lovelace", company: "SignupTest Co", email: EMAIL, password: "Str0ng!pass" }),
    });

    expect(res.status).toBe(409);
    const rows = await db.select().from(organizations).where(eq(organizations.name, "SignupTest Co"));
    expect(rows).toHaveLength(0); // org was rolled back
    expect(admin.adminDeleteUser).not.toHaveBeenCalled(); // failed before the user existed
  });
});

describe("POST /api/signup/confirm", () => {
  it("confirms with a 6-digit code", async () => {
    admin.confirmSignUp.mockResolvedValueOnce(undefined);
    const app = await makeApp();
    const res = await app.request("/api/signup/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, code: "123456" }),
    });
    expect(res.status).toBe(200);
    expect(admin.confirmSignUp).toHaveBeenCalledWith(EMAIL, "123456");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- signup`
Expected: FAIL — `Cannot find module '../signup.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/api/src/routes/signup.ts`:

```ts
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";
import { signupSchema, confirmSignupSchema } from "@nova-os/shared";
import {
  signUp,
  confirmSignUp,
  adminSetOrgAttributes,
  adminAddToGroup,
  adminDeleteUser,
  UsernameExistsException,
} from "../lib/cognito-admin.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

async function deleteOrg(db: Database, orgId: string): Promise<void> {
  // Org DELETE is RLS-restricted to the current tenant, so set context first.
  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.delete(organizations).where(eq(organizations.id, orgId));
  });
}

app.post("/", async (c) => {
  const db = c.get("db");
  const { firstName, lastName, company, email, password } = signupSchema.parse(await c.req.json());

  // 1. Create the tenant (permissive org_insert policy allows this with no context).
  const [org] = await db
    .insert(organizations)
    .values({ name: company, status: "onboarding" })
    .returning();

  try {
    // 2. Cognito self-signup (public web client).
    const { sub } = await signUp(email, password, firstName, lastName);

    try {
      // 3. Backend-only claims + group.
      await adminSetOrgAttributes(email, org.id, "owner");
      await adminAddToGroup(email, "owner");

      // 4. Owner users row, inside the RLS bootstrap tx.
      await db.transaction(async (tx) => {
        await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], org.id);
        await tx.insert(users).values({
          orgId: org.id,
          cognitoSub: sub,
          email,
          firstName,
          lastName,
          role: "owner",
        });
      });
    } catch (inner) {
      // User exists in Cognito but provisioning failed — remove it, then the org.
      await adminDeleteUser(email).catch(() => {});
      throw inner;
    }
  } catch (err) {
    await deleteOrg(db, org.id).catch(() => {});
    if (err instanceof UsernameExistsException) {
      return c.json({ error: "conflict", message: "An account with this email already exists" }, 409);
    }
    throw err; // bubbles to error-handler (500 + correlationId)
  }

  return c.json({ orgId: org.id, email }, 201);
});

app.post("/confirm", async (c) => {
  const { email, code } = confirmSignupSchema.parse(await c.req.json());
  await confirmSignUp(email, code);
  return c.json({ confirmed: true });
});

export default app;
```

- [ ] **Step 4: Mount the route**

In `apps/api/src/routes/index.ts`, add (matching the existing `export { default as … }` style):

```ts
export { default as signupRoutes } from "./signup.js";
```

In `apps/api/src/index.ts`, add `signupRoutes` to the barrel import and mount it (place near the other `app.route` calls):

```ts
app.route("/api/signup", signupRoutes);
```

- [ ] **Step 5: Run test to verify it passes**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/api test -- signup`
Expected: PASS (3 tests) — success provisioning, duplicate-email rollback (org gone, 409), confirm.

- [ ] **Step 6: Typecheck + commit**

Run: `pnpm --filter @nova-os/api typecheck`
Expected: clean.

```bash
git add apps/api/src/routes/signup.ts apps/api/src/routes/index.ts apps/api/src/index.ts apps/api/src/routes/__tests__/signup.test.ts
git commit -m "feat(api): POST /api/signup + /confirm — org+owner provisioning with rollback"
```

---

### Task 5: Infra — IAM for Cognito admin calls

The API Lambda now calls `AdminUpdateUserAttributes`, `AdminAddUserToGroup`, and `AdminDeleteUser`. Grant exactly those (plus `AdminGetUser` for future use) on the user-pool ARN. `SignUp`/`ConfirmSignUp` are unauthenticated public API calls needing no IAM. Platform-secret reads are already covered by Plan 2's `GetSecretValue` on `nova-os/*`.

**Files:**
- Modify: `infra/lib/api-stack.ts` (add a `cognito-idp` PolicyStatement; `props.userPool` is already threaded)
- Modify: `infra/test/stacks.test.ts` (assert the new actions)

**Interfaces:**
- Consumes: `props.userPool` (already on `ApiStackProps` from Plan 2) → `props.userPool.userPoolArn`.
- Produces: an IAM policy statement with `cognito-idp:AdminUpdateUserAttributes`, `AdminAddUserToGroup`, `AdminDeleteUser`, `AdminGetUser` on the pool ARN.

- [ ] **Step 1: Add the failing assertion**

In `infra/test/stacks.test.ts`, add a test inside the existing `describe("CDK Stacks", …)`. It reuses the `apiTemplate()` helper, so gate it on `hasApiDist` exactly like the existing ApiStack test (Task 6 of Plan 2 / commit 91a3b6e):

```ts
(hasApiDist ? it : it.skip)("ApiStack grants Cognito admin actions on the user pool", () => {
  const t = apiTemplate();
  t.hasResourceProperties("AWS::IAM::Policy", {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Action: Match.arrayWith([
            "cognito-idp:AdminUpdateUserAttributes",
            "cognito-idp:AdminAddUserToGroup",
            "cognito-idp:AdminDeleteUser",
          ]),
        }),
      ]),
    },
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/api build && pnpm --filter infra test`
Expected: the new test FAILS (no Cognito admin actions in any policy yet); existing tests still pass. (Build `apps/api/dist` first so the gated test actually runs rather than skipping.)

- [ ] **Step 3: Add the IAM statement**

Read `infra/lib/api-stack.ts` first to get the Lambda construct's variable name and how the existing Secrets Manager statement is attached. Then, right after that Secrets block, add (using the same attach method and the already-imported `iam`):

```ts
apiFn.addToRolePolicy(
  new iam.PolicyStatement({
    actions: [
      "cognito-idp:AdminUpdateUserAttributes",
      "cognito-idp:AdminAddUserToGroup",
      "cognito-idp:AdminDeleteUser",
      "cognito-idp:AdminGetUser",
    ],
    resources: [props.userPool.userPoolArn],
  })
);
```

(If the Lambda variable isn't `apiFn`, use the real name. If `iam` isn't imported, add `import * as iam from "aws-cdk-lib/aws-iam";`. If the existing Secrets statement uses `props.<fn>.role?.addToPrincipalPolicy(...)`, match that form.)

- [ ] **Step 4: Run tests + synth to verify**

Run: `pnpm --filter infra test && pnpm --filter infra run synth`
Expected: all infra tests PASS (incl. the new Cognito one, with dist present); synth succeeds.

- [ ] **Step 5: Commit**

```bash
git add infra/lib/api-stack.ts infra/test/stacks.test.ts
git commit -m "feat(infra): IAM for Cognito admin calls on the user pool"
```

---

## Self-Review

**1. Spec coverage (§6.2 signup, §6.1 write-attr, §7.3/§12 IAM, §9 bootstrap):**
- §6.2 `POST /api/signup` create org → SignUp → AdminUpdateUserAttributes → AdminAddUserToGroup → users insert → rollback: **Task 4** (orchestration) + **Task 2** (admin calls). ✅
- §6.2 `POST /api/signup/confirm` → ConfirmSignUp: **Task 4**. ✅
- §6.1 backend-only custom claims (client can't write them): enforced by Plan 2's write-attr lockdown; Task 2/4 set them via admin API only. ✅
- §7.3/§12 IAM `cognito-idp` admin actions on the pool: **Task 5**. ✅
- §9 bootstrap (org insert via permissive policy → set context → users insert; rollback deletes under context): **Task 4** `deleteOrg` + the users-insert tx. ✅
- §4 unauthenticated signup reachable through the `/api/*` guard: **Task 1** public-path bypass. ✅
- **Deferred to Plan 4 (connect flows), by design:** OAuth `state` helper, platform-config accessor, Shopify/Meta/Bosta connect routes, `PATCH /api/onboarding/complete`, `shopify_domain` unique index, webhook registration. The callback paths are *already* in `isPublicPath` (Task 1) so Plan 4 only adds handlers. **Deferred to Plan 5:** frontend signup/verify/login/wizard.

**2. Placeholder scan:** No TBD/TODO; every code step has full code; test bodies are concrete. ✅

**3. Type consistency:** `signUp` returns `{ sub }` (Task 2) → consumed as `sub` in Task 4. `adminSetOrgAttributes(email, orgId, role)` / `adminAddToGroup(email, group)` signatures match Task 4 call sites and Task 2 tests. `signupSchema` fields (`firstName,lastName,company,email,password`) match the route destructure and the frontend contract. `setOrgContext(db, orgId)` cast mirrors the existing `org-context.ts` pattern. `isPublicPath` covers `/api/signup`, `/api/signup/confirm`, and both callbacks — consistent across Tasks 1 and 4. ✅

---

## Execution Handoff

**Prerequisites for the executor:**
- Docker Postgres `nova-pg` up; `nova_os_test` migrated (`0000–0004`).
- `apps/api/dist` built before Task 5's infra test (`pnpm --filter @nova-os/api build`), else that test skips (CI-safe gate from Plan 2).
- No live Cognito/AWS needed — every external call is mocked.

**Plan complete and saved to `docs/superpowers/plans/2026-07-02-onboarding-signup-provisioning.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
