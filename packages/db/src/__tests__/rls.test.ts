import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql as rawSql } from "drizzle-orm";
import { setOrgContext } from "../rls.js";
import { users as usersTable } from "../schema/index.js";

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
    // Serialize with an advisory lock: vitest runs test files concurrently,
    // and signup-rls.test.ts re-applies this same migration — without the
    // lock, one file's DROP can interleave with the other's CREATE and throw
    // "policy ... already exists".
    await sql`select pg_advisory_lock(7270015551)`;
    try {
      await applyMigration(sql, rlsMigrationSql());
    } finally {
      await sql`select pg_advisory_unlock(7270015551)`;
    }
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
});
