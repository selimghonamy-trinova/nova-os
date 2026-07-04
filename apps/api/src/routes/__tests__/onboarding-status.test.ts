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
