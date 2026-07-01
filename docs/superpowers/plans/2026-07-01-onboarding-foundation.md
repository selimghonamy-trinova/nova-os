# Onboarding Foundation (Multi-Tenant Data Model + RLS) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `onboarding` org status + owner name fields, and make Postgres Row-Level Security actually enforce per-tenant isolation.

**Architecture:** Two Drizzle schema edits produce a generated migration; a second hand-written ("custom") migration enables + FORCEs RLS on every org-scoped table with command-specific policies (permissive INSERT on `organizations` for signup bootstrap, `current_setting('app.current_org')`-scoped for everything else). An integration test proves org A cannot read/insert org B's rows.

**Tech Stack:** TypeScript (ESM), Drizzle ORM + drizzle-kit, PostgreSQL 16, Vitest, pnpm workspaces.

**Spec:** `docs/superpowers/specs/2026-06-30-onboarding-design.md` (§5 data model, §9 RLS).

**Plan scope:** This is **Plan 1 of 4** for the onboarding feature. It delivers the DB foundation only. Plans 2–4 (real Cognito auth + secrets; signup + OAuth backend; frontend wizard) build on it and are written separately.

## Global Constraints
- **ESM import convention:** imports from local `.ts` source use the `.js` extension (e.g. `from "./users.js"`). Do not "fix" this.
- **TypeScript `strict: true`** across all packages.
- **Migrations live in** `packages/db/drizzle/`, registered in `packages/db/drizzle/meta/_journal.json`. Generate with drizzle-kit; never hand-number without updating the journal.
- **RLS setting name is exactly** `app.current_org`, read as `current_setting('app.current_org', true)::uuid` (the `true` = missing-ok, avoids errors when unset). This matches `apps/api/src/middleware/org-context.ts` and `packages/db/src/rls.ts`.
- **DB for applying/testing migrations:** use a dedicated **`nova_os_test`** database on the local Docker Postgres — `DATABASE_URL=postgres://postgres:nova@localhost:5432/nova_os_test`. The controller has provisioned it fresh and applied the existing migrations (0000–0002). Do **not** use the shared dev DB `nova_os`: it holds unrelated data, and applying FORCE-RLS there would break local dev (the dev `org-context` path does not set `app.current_org`, so scoped reads would return nothing).
- **Use `drizzle-kit migrate`, never `push`:** `migrate` builds a correct baseline on this schema (verified). `push` fails on this schema (introspection errors on the `shipment_type` enum — the documented migration-drift issue). After generating, still **read the generated SQL** and confirm it contains only the intended change.
- **Fresh test DB:** `nova_os_test` starts empty, so adding `NOT NULL` columns without defaults applies cleanly (no existing rows).
- **RLS + superusers:** `FORCE ROW LEVEL SECURITY` does NOT apply to Postgres **superusers**. The local `postgres` role is a superuser, so the isolation test must exercise policies as a **non-superuser role** via `SET LOCAL ROLE` (in production the app connects via RDS as a non-superuser, so RLS applies there). Every top-level statement in the RLS migration is separated by `--> statement-breakpoint`, and the test splits on that marker to run statements one-by-one (postgres.js cannot run a multi-statement string over the extended protocol).

---

## File Structure

- `packages/db/src/schema/organizations.ts` — add `"onboarding"` to `orgStatusEnum`.
- `packages/db/src/schema/users.ts` — add `firstName`, `lastName` columns.
- `packages/db/src/__tests__/schema.test.ts` — assert the new column/enum shape (unit, no DB).
- `packages/db/drizzle/000N_*.sql` (generated) — enum value + user columns.
- `packages/db/drizzle/000M_rls_policies.sql` (custom) — enable/force RLS + policies.
- `packages/db/src/__tests__/rls.test.ts` — integration test proving isolation (gated on `DATABASE_URL`).

---

### Task 1: Schema changes — `onboarding` status + owner name fields

**Files:**
- Modify: `packages/db/src/schema/organizations.ts:3`
- Modify: `packages/db/src/schema/users.ts:11-20`
- Test: `packages/db/src/__tests__/schema.test.ts` (add cases)
- Create (generated): `packages/db/drizzle/000N_<name>.sql`

**Interfaces:**
- Produces: `orgStatusEnum.enumValues` includes `"onboarding"`; `users` table has `firstName` (`first_name`) and `lastName` (`last_name`) `varchar(255) NOT NULL`. Plan 3's signup handler relies on these columns existing.

- [ ] **Step 1: Write the failing test**

Add to `packages/db/src/__tests__/schema.test.ts` (append inside the existing `describe("database schema", …)` block, before its closing `});`):

```ts
  it("org_status enum includes onboarding", () => {
    expect(organizations.status.enumValues).toContain("onboarding");
  });

  it("users table has firstName and lastName columns", () => {
    const columns = Object.keys(users);
    expect(columns).toContain("firstName");
    expect(columns).toContain("lastName");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @nova-os/db test -- schema`
Expected: FAIL — the two new cases fail (`onboarding` not in enum; `firstName`/`lastName` not in columns).

- [ ] **Step 3: Edit the schema**

In `packages/db/src/schema/organizations.ts`, change line 3 from:

```ts
export const orgStatusEnum = pgEnum("org_status", ["active", "inactive"]);
```

to:

```ts
export const orgStatusEnum = pgEnum("org_status", ["active", "inactive", "onboarding"]);
```

In `packages/db/src/schema/users.ts`, add the two columns after `email` (keep the existing `role`/`createdAt` lines):

```ts
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  cognitoSub: varchar("cognito_sub", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull(),
  firstName: varchar("first_name", { length: 255 }).notNull(),
  lastName: varchar("last_name", { length: 255 }).notNull(),
  role: userRoleEnum("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @nova-os/db test -- schema`
Expected: PASS (all cases, including the two new ones).

- [ ] **Step 5: Generate the migration**

Run: `cd packages/db && DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm exec drizzle-kit generate --name add-onboarding-status-and-user-names`

Then **read the newest file** in `packages/db/drizzle/` (e.g. `0003_add-onboarding-status-and-user-names.sql`). Confirm it contains exactly:
- `ALTER TYPE "public"."org_status" ADD VALUE 'onboarding';`
- `ALTER TABLE "users" ADD COLUMN "first_name" varchar(255) NOT NULL;`
- `ALTER TABLE "users" ADD COLUMN "last_name" varchar(255) NOT NULL;`

If drizzle-kit emitted unrelated drift (e.g. changes to other tables), discard those hunks — keep only the three statements above. If `ADD VALUE` is in the same statement group as other DDL and fails on apply, note that `ALTER TYPE … ADD VALUE` cannot run inside a transaction with dependent usage; drizzle's `--breakpoints` split (default) handles this — keep the `--> statement-breakpoint` separators.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/organizations.ts packages/db/src/schema/users.ts \
  packages/db/src/__tests__/schema.test.ts packages/db/drizzle/
git commit -m "feat(db): add onboarding org status and user name fields"
```

---

### Task 2: RLS policies migration + isolation test

**Files:**
- Create (custom migration): `packages/db/drizzle/000M_rls_policies.sql`
- Modify: `packages/db/drizzle/meta/_journal.json` (drizzle-kit does this when generating a custom migration)
- Test: `packages/db/src/__tests__/rls.test.ts`

**Interfaces:**
- Consumes: `app.current_org` session setting (set via `setOrgContext` / `SET LOCAL app.current_org`).
- Produces: RLS enforced (`ENABLE` + `FORCE`) on all org-scoped tables; policy named `org_isolation` on each; `organizations` has a permissive `org_insert` policy allowing new-org creation. Plan 3's signup transaction relies on: (a) being able to `INSERT` into `organizations` with no `app.current_org` set, then (b) `INSERT` into `users` after `SET LOCAL app.current_org = <new org id>`.

- [ ] **Step 1: Write the failing integration test**

Create `packages/db/src/__tests__/rls.test.ts`:

```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
// Integration test: requires a live Postgres with the schema already applied.
const d = DATABASE_URL ? describe : describe.skip;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DRIZZLE_DIR = path.resolve(__dirname, "../../drizzle");

function rlsMigrationSql(): string {
  const file = readdirSync(DRIZZLE_DIR).find((f) => f.endsWith("_rls_policies.sql"));
  if (!file) throw new Error("rls_policies migration not found");
  return readFileSync(path.join(DRIZZLE_DIR, file), "utf-8");
}

// The RLS migration has one top-level statement per "--> statement-breakpoint"
// chunk. postgres.js cannot run a multi-statement string over the extended
// protocol, so run each chunk separately (same split drizzle-kit migrate uses).
async function applyMigration(client: postgres.Sql, text: string) {
  const chunks = text
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const chunk of chunks) {
    await client.unsafe(chunk);
  }
}

d("row-level security", () => {
  const sql = postgres(DATABASE_URL!, { max: 1 });
  const ORG_A = "11111111-1111-1111-1111-111111111111";
  const ORG_B = "22222222-2222-2222-2222-222222222222";
  const APP_ROLE = "nova_test_app";

  beforeAll(async () => {
    // Apply the RLS migration (idempotent: it DROPs policies before CREATE).
    await applyMigration(sql, rlsMigrationSql());
    // Superusers bypass RLS even under FORCE. The local `postgres` role is a
    // superuser, so policies can only be exercised as a NON-superuser role
    // (mirrors the prod app DB role). Create it if absent; grant table access.
    await sql.unsafe(
      "do $$ begin if not exists (select from pg_roles where rolname = 'nova_test_app') " +
        "then create role nova_test_app nosuperuser; end if; end $$;"
    );
    await sql`grant usage on schema public to ${sql(APP_ROLE)}`;
    await sql`grant select, insert, update, delete on all tables in schema public to ${sql(APP_ROLE)}`;
    // Seed as superuser (bypasses RLS for setup).
    await sql`insert into organizations (id, name, status) values (${ORG_A}, 'Org A', 'onboarding') on conflict (id) do nothing`;
    await sql`insert into organizations (id, name, status) values (${ORG_B}, 'Org B', 'onboarding') on conflict (id) do nothing`;
    await sql`insert into users (org_id, cognito_sub, email, first_name, last_name, role)
             values (${ORG_A}, 'sub-a', 'a@a.com', 'A', 'Owner', 'owner') on conflict (cognito_sub) do nothing`;
    await sql`insert into users (org_id, cognito_sub, email, first_name, last_name, role)
             values (${ORG_B}, 'sub-b', 'b@b.com', 'B', 'Owner', 'owner') on conflict (cognito_sub) do nothing`;
  });

  afterAll(async () => {
    await sql`delete from users where org_id in (${ORG_A}, ${ORG_B})`;
    await sql`delete from organizations where id in (${ORG_A}, ${ORG_B})`;
    await sql.end();
  });

  // Each assertion runs as the non-superuser role, in a tx that first sets the
  // tenant GUC, so the policies actually take effect.
  it("SELECT returns only the current org's users", async () => {
    const rows = await sql.begin(async (tx) => {
      await tx`select set_config('app.current_org', ${ORG_A}, true)`;
      await tx`set local role ${sql(APP_ROLE)}`;
      return tx`select org_id from users`;
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.org_id === ORG_A)).toBe(true);
  });

  it("SELECT on organizations returns only the current org", async () => {
    const rows = await sql.begin(async (tx) => {
      await tx`select set_config('app.current_org', ${ORG_A}, true)`;
      await tx`set local role ${sql(APP_ROLE)}`;
      return tx`select id from organizations where id in (${ORG_A}, ${ORG_B})`;
    });
    expect(rows.map((r) => r.id)).toEqual([ORG_A]);
  });

  it("INSERT of another org's row is blocked by WITH CHECK", async () => {
    await expect(
      sql.begin(async (tx) => {
        await tx`select set_config('app.current_org', ${ORG_A}, true)`;
        await tx`set local role ${sql(APP_ROLE)}`;
        await tx`insert into users (org_id, cognito_sub, email, first_name, last_name, role)
                 values (${ORG_B}, 'sub-evil', 'evil@x.com', 'E', 'Vil', 'owner')`;
      })
    ).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Ensure the schema is applied to the local DB first (`cd packages/db && DATABASE_URL=… pnpm exec drizzle-kit migrate`), then:

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test -- rls`
Expected: FAIL — the `_rls_policies.sql` migration does not exist yet (`beforeAll` throws "rls_policies migration not found"). (If `DATABASE_URL` is unset the suite is skipped — for this task it must be set.)

- [ ] **Step 3: Create the custom migration file**

Run: `cd packages/db && DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm exec drizzle-kit generate --custom --name rls_policies`

This creates an empty `packages/db/drizzle/000M_rls_policies.sql` and adds a journal entry. Replace the file's contents with:

```sql
-- Enable + FORCE row-level security and per-tenant isolation policies.
-- FORCE is required, otherwise the table OWNER bypasses policies.
-- (Superusers still bypass RLS — the app connects as a non-superuser role.)
-- Re-runnable: policies are dropped before being (re)created.
-- One top-level statement per --> statement-breakpoint chunk.

-- organizations: SELECT/UPDATE/DELETE scoped to current org; INSERT permissive
-- (signup creates a new org before any context exists; only the controlled
-- unauthenticated signup path inserts orgs).
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "org_isolation" ON "organizations";
--> statement-breakpoint
DROP POLICY IF EXISTS "org_insert" ON "organizations";
--> statement-breakpoint
CREATE POLICY "org_isolation" ON "organizations"
  FOR ALL
  USING (id = current_setting('app.current_org', true)::uuid)
  WITH CHECK (id = current_setting('app.current_org', true)::uuid);
--> statement-breakpoint
CREATE POLICY "org_insert" ON "organizations"
  FOR INSERT
  WITH CHECK (true);
--> statement-breakpoint

-- org-scoped tables: full isolation on org_id.
DO $$
DECLARE
  t text;
  org_tables text[] := ARRAY[
    'users','products','variants','cost_inputs','orders','order_line_items',
    'refunds_returns','shipments','ad_campaigns','ad_insights','daily_metrics',
    'sync_log','expenses','employees','campaign_product_mappings'
  ];
BEGIN
  FOREACH t IN ARRAY org_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS org_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY org_isolation ON %I FOR ALL '
      || 'USING (org_id = current_setting(''app.current_org'', true)::uuid) '
      || 'WITH CHECK (org_id = current_setting(''app.current_org'', true)::uuid)',
      t
    );
  END LOOP;
END $$;
```

> Note: `org_isolation` on `organizations` is `FOR ALL`; the separate `org_insert` (`FOR INSERT WITH CHECK (true)`) is additive — Postgres permits an INSERT if *any* permissive INSERT policy passes, so new orgs can be created while reads/updates stay scoped.

- [ ] **Step 4: Run test to verify it passes**

Apply the new migration, then run the test:

Run: `cd packages/db && DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm exec drizzle-kit migrate`
Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test -- rls`
Expected: PASS — all three isolation cases pass.

- [ ] **Step 5: Verify the full db test suite is green**

Run: `DATABASE_URL="postgres://postgres:nova@localhost:5432/nova_os_test" pnpm --filter @nova-os/db test`
Expected: PASS — schema unit tests + RLS integration tests.

- [ ] **Step 6: Commit**

```bash
git add packages/db/drizzle/ packages/db/src/__tests__/rls.test.ts
git commit -m "feat(db): enforce row-level security for tenant isolation"
```

---

## Post-Plan Verification
- [ ] `pnpm --filter @nova-os/db typecheck` passes.
- [ ] `pnpm --filter @nova-os/db test` passes (with `DATABASE_URL` set for RLS).
- [ ] Manually confirm in `psql`: `SET app.current_org = '11111111-...'; SELECT count(*) FROM orders;` returns only that org's rows once real data exists.

## Self-Review (done against spec §5, §9)
- **§5 data model:** `onboarding` status ✓ (Task 1), user `firstName`/`lastName` ✓ (Task 1). Secret ARN columns already exist — no change needed.
- **§9 RLS:** ENABLE+FORCE on all listed org tables ✓, `organizations`/`users` policies ✓, `current_setting(...,true)::uuid` pattern ✓, bootstrap via permissive org INSERT + set-context-before-user-insert ✓ (Task 2), isolation proven by test ✓.
- **No placeholders**; all SQL/TS shown in full. Column names (`first_name`/`last_name`, `firstName`/`lastName`) consistent between schema edit and test.

---

## Roadmap — remaining onboarding plans (written after this one)
- **Plan 2 — Real auth + secrets:** `aws-jwt-verify` in `packages/auth` (replace unsafe `extractClaims`), Cognito pool changes (self-signup, write-attr restriction), per-org + platform Secrets Manager module, IAM in `infra/lib/api-stack.ts`, `GET /api/me`.
- **Plan 3 — Signup + onboarding backend:** `POST /api/signup` (+`/confirm`) with org+owner provisioning and rollback; Shopify/Meta OAuth install+callback routes with signed `state`; Bosta key validate+store; `PATCH /api/onboarding/complete`; webhook→org mapping.
- **Plan 4 — Frontend:** real Cognito auth hook + signup/verify/login pages; resumable onboarding stepper wizard; dashboard gating on `org.status`.
