import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const cfg = {
  getMetaAppConfig: vi.fn(async () => ({ appId: "app", appSecret: "sec", redirectUrl: "https://api.nova/cb" })),
  getOAuthStateKey: vi.fn(async () => "state-key"),
};
vi.mock("../../lib/platform-config.js", () => cfg);

const secrets = {
  putOrgSecret: vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/meta"),
  getSecret: vi.fn(async () => JSON.stringify({ accessToken: "long", tokenType: "bearer", expiresAt: 0 })),
};
vi.mock("../../lib/secrets.js", () => secrets);

const meta = {
  buildLoginUrl: vi.fn(() => "https://www.facebook.com/v21.0/dialog/oauth?x=1"),
  exchangeCodeForToken: vi.fn(async () => ({ accessToken: "short", expiresIn: 3600 })),
  exchangeForLongLived: vi.fn(async () => ({ accessToken: "long", expiresIn: 5184000 })),
  listAdAccounts: vi.fn(async () => [{ id: "111", name: "Brand A" }]),
};
vi.mock("@nova-os/meta-ads", () => meta);

import { signState } from "../../lib/oauth-state.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];
const OWNER = { sub: "s", orgId: "", role: "owner" as const, email: "o@x.com" };

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "MetaTest Co", status: "onboarding", metaSecretArn: "arn:existing" });
  orgIds.push(id);
  return id;
}

async function makeApp(orgId: string, isCallback = false) {
  const { default: routes } = await import("../integrations/meta.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    if (!isCallback) c.set("claims", { ...OWNER, orgId });
    await next();
  });
  app.route("/api/integrations/meta", routes);
  return app;
}

beforeEach(() => { for (const f of [...Object.values(cfg), ...Object.values(meta), ...Object.values(secrets)]) (f as any).mockClear?.(); process.env.APP_BASE_URL = "https://app.nova"; });
afterEach(async () => {
  for (const id of orgIds.splice(0)) {
    await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); });
  }
});

describe("Meta connect", () => {
  it("callback exchanges, stores the long-lived token, redirects", async () => {
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp(orgId, true);
    const res = await app.request(`/api/integrations/meta/callback?code=c&state=${encodeURIComponent(state)}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?meta=connected");
    expect(meta.exchangeForLongLived).toHaveBeenCalled();
    expect(secrets.putOrgSecret).toHaveBeenCalledWith(orgId, "meta", expect.stringContaining("long"));
  });

  it("ad-accounts returns the list from the stored token", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/meta/ad-accounts");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accounts: [{ id: "111", name: "Brand A" }] });
  });

  it("ad-account saves the chosen account id", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/meta/ad-account", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ adAccountId: "111" }),
    });
    expect(res.status).toBe(200);
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.metaAdAccountId).toBe("111");
  });

  it("connect returns the authorize URL as JSON (not a redirect)", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/meta/connect");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth?x=1" });
  });

  it("callback redirects with reason=invalid on an invalid state", async () => {
    const app = await makeApp("unused", true);
    const res = await app.request("/api/integrations/meta/callback?code=c&state=bad");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?meta=error&reason=invalid");
  });
});
