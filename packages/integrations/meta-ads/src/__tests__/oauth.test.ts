import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildLoginUrl, exchangeCodeForToken, exchangeForLongLived, listAdAccounts } from "../oauth.js";

describe("buildLoginUrl", () => {
  it("builds the FB dialog URL", () => {
    const u = new URL(buildLoginUrl({ appId: "app", scopes: ["ads_read", "read_insights"], redirectUri: "https://api.nova/cb", state: "st" }));
    expect(u.origin + u.pathname).toBe("https://www.facebook.com/v21.0/dialog/oauth");
    expect(u.searchParams.get("client_id")).toBe("app");
    expect(u.searchParams.get("scope")).toBe("ads_read,read_insights");
    expect(u.searchParams.get("redirect_uri")).toBe("https://api.nova/cb");
    expect(u.searchParams.get("state")).toBe("st");
  });
});

describe("token exchanges + ad accounts", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("exchangeCodeForToken returns token + expiry", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "short", expires_in: 3600 }) });
    const res = await exchangeCodeForToken({ appId: "app", appSecret: "sec", redirectUri: "https://api.nova/cb", code: "c" });
    expect(res).toEqual({ accessToken: "short", expiresIn: 3600 });
    const [url] = (fetch as any).mock.calls[0];
    expect(String(url)).toContain("https://graph.facebook.com/v21.0/oauth/access_token");
    expect(String(url)).toContain("code=c");
  });

  it("exchangeForLongLived uses fb_exchange_token grant", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "long", expires_in: 5184000 }) });
    const res = await exchangeForLongLived({ appId: "app", appSecret: "sec", shortLivedToken: "short" });
    expect(res).toEqual({ accessToken: "long", expiresIn: 5184000 });
    expect(String((fetch as any).mock.calls[0][0])).toContain("grant_type=fb_exchange_token");
  });

  it("listAdAccounts maps account_id + name", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: true, json: async () => ({ data: [{ account_id: "111", name: "Brand A" }, { account_id: "222", name: "Brand B" }] }) });
    const res = await listAdAccounts("long");
    expect(res).toEqual([{ id: "111", name: "Brand A" }, { id: "222", name: "Brand B" }]);
  });

  it("throws on a non-ok response", async () => {
    (fetch as any).mockResolvedValueOnce({ ok: false, status: 400, text: async () => "bad" });
    await expect(listAdAccounts("x")).rejects.toThrow();
  });
});
