import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const cfg = {
  getShopifyAppConfig: vi.fn(async () => ({ clientId: "cid", clientSecret: "csec", redirectUrl: "https://api.nova/cb" })),
  getOAuthStateKey: vi.fn(async () => "state-key"),
};
vi.mock("../../lib/platform-config.js", () => cfg);

const putOrgSecret = vi.fn(async () => "arn:aws:secretsmanager:me-south-1:1:secret:nova-os/x/shopify");
vi.mock("../../lib/secrets.js", () => ({ putOrgSecret }));

const shopify = {
  exchangeCode: vi.fn(async () => ({ accessToken: "tok", scope: "read_orders" })),
  registerWebhook: vi.fn(async () => {}),
  verifyOAuthHmac: vi.fn(() => true),
  buildInstallUrl: vi.fn(() => "https://demo.myshopify.com/admin/oauth/authorize?x=1"),
};
vi.mock("@nova-os/shopify", () => shopify);

import { signState } from "../../lib/oauth-state.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);
const orgIds: string[] = [];

async function seedOrg(): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(organizations).values({ id, name: "ShopifyTest Co", status: "onboarding" });
  orgIds.push(id);
  return id;
}

async function makeApp(claimsOrgId?: string) {
  const { default: routes } = await import("../integrations/shopify.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    if (claimsOrgId) c.set("claims", { sub: "s", orgId: claimsOrgId, role: "owner" as const, email: "o@x.com" });
    await next();
  });
  app.route("/api/integrations/shopify", routes);
  return app;
}

beforeEach(() => {
  shopify.verifyOAuthHmac.mockReturnValue(true);
  putOrgSecret.mockClear();
  shopify.registerWebhook.mockClear();
  shopify.registerWebhook.mockImplementation(async () => {});
  shopify.exchangeCode.mockClear();
  process.env.APP_BASE_URL = "https://app.nova";
  process.env.API_BASE_URL = "https://api.test";
});
afterEach(async () => {
  for (const id of orgIds.splice(0)) {
    await db.transaction(async (tx) => { await setOrgContext(tx as any, id); await tx.delete(organizations).where(eq(organizations.id, id)); });
  }
});

describe("GET /api/integrations/shopify/install", () => {
  it("returns the authorize URL as JSON (not a redirect)", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/shopify/install?shop=demo.myshopify.com");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authorizeUrl: "https://demo.myshopify.com/admin/oauth/authorize?x=1" });
  });

  it("400s on a non-myshopify domain", async () => {
    const orgId = await seedOrg();
    const app = await makeApp(orgId);
    const res = await app.request("/api/integrations/shopify/install?shop=evil.com");
    expect(res.status).toBe(400);
  });
});

describe("GET /api/integrations/shopify/callback", () => {
  it("stores the token, links the shop, registers webhooks, redirects", async () => {
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?shopify=connected");
    expect(putOrgSecret).toHaveBeenCalledWith(orgId, "shopify", JSON.stringify({ shop: "demo.myshopify.com", accessToken: "tok", scope: "read_orders" }));
    expect(shopify.registerWebhook).toHaveBeenCalled();
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.shopifyDomain).toBe("demo.myshopify.com");
    expect(org.shopifySecretArn).toContain("nova-os/");
  });

  it("redirects with reason=invalid on a bad Shopify HMAC", async () => {
    shopify.verifyOAuthHmac.mockReturnValue(false);
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=bad&timestamp=1`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=invalid");
  });

  it("redirects with reason=invalid_shop on a bad shop domain", async () => {
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=evil.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=invalid_shop");
  });

  it("redirects with reason=conflict when the shop is already linked to another org, before any exchange/secret write", async () => {
    const otherId = crypto.randomUUID();
    await db.insert(organizations).values({ id: otherId, name: "Other Co", shopifyDomain: "taken.myshopify.com", status: "active" });
    orgIds.push(otherId);
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=taken.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/onboarding?shopify=error&reason=conflict");
    // Reserve-first: the conflict is caught by the organizations_shopify_domain_unique
    // index on the reservation UPDATE, before Shopify's one-time code is exchanged or any
    // secret is written (and before RLS visibility could ever matter, since this fires
    // even for the superuser test connection).
    expect(shopify.exchangeCode).not.toHaveBeenCalled();
    expect(putOrgSecret).not.toHaveBeenCalled();
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.shopifyDomain).toBeNull();
  });

  it("still redirects (302) when a webhook registration fails, since it's best-effort", async () => {
    shopify.registerWebhook.mockImplementationOnce(async () => {});
    shopify.registerWebhook.mockImplementationOnce(async () => { throw new Error("boom"); });
    const orgId = await seedOrg();
    const state = signState(orgId, "state-key");
    const app = await makeApp();
    const res = await app.request(`/api/integrations/shopify/callback?shop=demo.myshopify.com&code=c&state=${encodeURIComponent(state)}&hmac=h&timestamp=1`);
    expect(res.status).toBe(302);
    expect(putOrgSecret).toHaveBeenCalled();
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    expect(org.shopifyDomain).toBe("demo.myshopify.com");
    expect(org.shopifySecretArn).toContain("nova-os/");
  });
});
