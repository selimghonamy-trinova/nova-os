import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postgres from "postgres";
import { randomUUID } from "node:crypto";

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

// Same chunking as rls.test.ts / drizzle-kit migrate: one top-level statement
// per "--> statement-breakpoint" chunk (postgres.js can't run a multi-statement
// string over the extended protocol).
async function applyMigration(client: postgres.Sql, text: string) {
  const chunks = text
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const chunk of chunks) {
    await client.unsafe(chunk);
  }
}

// Regression test for C1: under prod FORCE RLS (non-superuser app role), an
// `organizations` INSERT ... RETURNING with no `app.current_org` set throws,
// because RETURNING re-applies the org_isolation SELECT policy
// (`id = current_setting('app.current_org', true)::uuid`) to the inserted
// row — and with no context that's `id = NULL`, so the just-inserted row is
// invisible. The plain INSERT (no RETURNING) only needs the permissive
// `org_insert WITH CHECK (true)` policy, so it succeeds. signup.ts must never
// regress to using `.returning()` on this insert.
d("signup org insert under FORCE RLS", () => {
  const sql = postgres(DATABASE_URL!, { max: 1 });
  const APP_ROLE = "nova_test_app";

  beforeAll(async () => {
    // Apply the RLS migration (idempotent: it DROPs policies before CREATE).
    // Serialize with an advisory lock: vitest runs test files concurrently,
    // and rls.test.ts re-applies this same migration — without the lock, one
    // file's DROP can interleave with the other's CREATE and throw
    // "policy ... already exists". Same lock key as rls.test.ts so both wait
    // on each other rather than colliding.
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
    await sql.unsafe(`grant usage on schema public to "${APP_ROLE}"`);
    await sql.unsafe(`grant select, insert, update, delete on all tables in schema public to "${APP_ROLE}"`);
  });

  afterAll(async () => {
    await sql.end();
  });

  it("INSERT with no RETURNING succeeds with no app.current_org set", async () => {
    const orgId = randomUUID();
    await sql.begin(async (tx) => {
      await tx`set local role ${sql(APP_ROLE)}`;
      // No set_config('app.current_org', ...) — mirrors the moment in signup
      // where the org doesn't exist yet, so there's no context to set.
      await tx`insert into organizations (id, name, status) values (${orgId}, 'RLS Insert Test Co', 'onboarding')`;
    });

    // Verify as superuser (bypasses RLS) that the row really landed.
    const rows = await sql`select id from organizations where id = ${orgId}`;
    expect(rows).toHaveLength(1);

    await sql`delete from organizations where id = ${orgId}`;
  });

  it("the same INSERT WITH RETURNING id throws (documents the root cause)", async () => {
    const orgId = randomUUID();
    await expect(
      sql.begin(async (tx) => {
        await tx`set local role ${sql(APP_ROLE)}`;
        await tx`insert into organizations (id, name, status) values (${orgId}, 'RLS Returning Test Co', 'onboarding') returning id`;
      })
    ).rejects.toThrow(/row-level security/i);

    // The transaction rolled back on the throw, so nothing to clean up — but
    // confirm as superuser that no row leaked.
    const rows = await sql`select id from organizations where id = ${orgId}`;
    expect(rows).toHaveLength(0);
  });
});
