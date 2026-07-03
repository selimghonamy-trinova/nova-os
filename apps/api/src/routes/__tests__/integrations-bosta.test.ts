import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const getAnalytics = vi.fn();
// Note: mockImplementation must be a `function` (not an arrow fn) so vitest can invoke it
// via `new BostaClient(apiKey)`, matching the real class's construction in the route.
vi.mock("@nova-os/bosta", () => ({ BostaClient: vi.fn().mockImplementation(function () { return { getAnalytics }; }) }));

const putOrgSecret = vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/bosta");
vi.mock("../../lib/secrets.js", () => ({ putOrgSecret }));

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];
const OWNER = { sub: "s", orgId: "", role: "owner" as const, email: "o@x.com" };

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "BostaTest Co", status: "onboarding" });
  orgIds.push(id);
  return id;
}
async function makeApp(orgId: string) {
  const { default: routes } = await import("../integrations/bosta.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); c.set("claims", { ...OWNER, orgId }); await next(); });
  app.route("/api/integrations/bosta", routes);
  return app;
}
beforeEach(() => { getAnalytics.mockReset(); putOrgSecret.mockClear(); });
afterEach(async () => { for (const id of orgIds.splice(0)) await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); }); });

describe("POST /api/integrations/bosta", () => {
  it("validates the key then stores it", async () => {
    getAnalytics.mockResolvedValueOnce({ total: 0 });
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/bosta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey: "good-key" }) });
    expect(res.status).toBe(200);
    expect(putOrgSecret).toHaveBeenCalledWith(orgId, "bosta", "good-key");
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.bostaSecretArn).toContain("nova-os/");
  });

  it("returns 400 when the key is invalid (live call throws)", async () => {
    getAnalytics.mockRejectedValueOnce(new Error("Bosta API 401"));
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/bosta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey: "bad" }) });
    expect(res.status).toBe(400);
    expect(putOrgSecret).not.toHaveBeenCalled();
  });
});
