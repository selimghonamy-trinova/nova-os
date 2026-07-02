import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Hono } from "hono";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import type { HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";
import meRoutes from "../me.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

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
    const a = new Hono<Env>();
    // Stub the auth+org-context middleware: set claims + a tenant-scoped db.
    a.use("/api/me", async (c, next) => {
      const db = drizzle(client);
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.current_org', ${ORG}, true)`);
        c.set("claims", { sub: SUB, orgId: ORG, role: "owner", email: "me@me.com" });
        c.set("db", tx as unknown as Database);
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
