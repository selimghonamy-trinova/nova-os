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

  it("400s when Meta is authorized but no ad account is selected", async () => {
    const orgId = await seedOrg({ shopifySecretArn: "a", metaSecretArn: "b", bostaSecretArn: "c" }); // metaAdAccountId missing
    const app = await makeApp(orgId);
    const res = await app.request("/api/onboarding/complete", { method: "PATCH" });
    expect(res.status).toBe(400);
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.status).toBe("onboarding");
  });
});
