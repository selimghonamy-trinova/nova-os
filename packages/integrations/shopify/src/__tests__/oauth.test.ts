import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "../oauth.js";

describe("buildInstallUrl", () => {
  it("builds the authorize URL with scopes, redirect, and state", () => {
    const url = buildInstallUrl({
      shop: "demo.myshopify.com",
      clientId: "cid",
      scopes: ["read_orders", "read_products"],
      redirectUri: "https://api.nova/cb",
      state: "st",
    });
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://demo.myshopify.com/admin/oauth/authorize");
    expect(u.searchParams.get("client_id")).toBe("cid");
    expect(u.searchParams.get("scope")).toBe("read_orders,read_products");
    expect(u.searchParams.get("redirect_uri")).toBe("https://api.nova/cb");
    expect(u.searchParams.get("state")).toBe("st");
  });
});

describe("verifyOAuthHmac", () => {
  const secret = "shh";
  function withHmac(params: Record<string, string>): Record<string, string> {
    const message = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
    const hmac = createHmac("sha256", secret).update(message).digest("hex");
    return { ...params, hmac };
  }
  it("accepts a correctly signed query", () => {
    expect(verifyOAuthHmac(withHmac({ code: "c", shop: "demo.myshopify.com", state: "st", timestamp: "1" }), secret)).toBe(true);
  });
  it("rejects a tampered query", () => {
    const q = withHmac({ code: "c", shop: "demo.myshopify.com", state: "st", timestamp: "1" });
    q.code = "tampered";
    expect(verifyOAuthHmac(q, secret)).toBe(false);
  });
});

describe("exchangeCode + registerWebhook", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("exchangeCode posts the code and returns token + scope", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "tok", scope: "read_orders" }) });
    const res = await exchangeCode({ shop: "demo.myshopify.com", clientId: "cid", clientSecret: "csec", code: "code123" });
    expect(res).toEqual({ accessToken: "tok", scope: "read_orders" });
    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe("https://demo.myshopify.com/admin/oauth/access_token");
    expect(JSON.parse(init.body)).toEqual({ client_id: "cid", client_secret: "csec", code: "code123" });
  });

  it("exchangeCode throws on a non-ok response", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: false, status: 401, text: async () => "bad" });
    await expect(exchangeCode({ shop: "demo.myshopify.com", clientId: "cid", clientSecret: "csec", code: "x" })).rejects.toThrow();
  });

  it("registerWebhook posts the topic + address", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ webhook: { id: 1 } }) });
    await registerWebhook({ shop: "demo.myshopify.com", accessToken: "tok", topic: "orders/create", address: "https://hooks.nova/shopify" });
    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe("https://demo.myshopify.com/admin/api/2024-10/webhooks.json");
    expect(init.headers["X-Shopify-Access-Token"]).toBe("tok");
    expect(JSON.parse(init.body)).toEqual({ webhook: { topic: "orders/create", address: "https://hooks.nova/shopify", format: "json" } });
  });
});
