import { describe, it, expect, vi, beforeEach } from "vitest";

const getPlatformSecretJson = vi.fn();
vi.mock("../secrets.js", () => ({ getPlatformSecretJson }));

beforeEach(() => {
  vi.resetModules();
  getPlatformSecretJson.mockReset();
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
});

describe("platform-config (dev)", () => {
  it("reads shopify config + state key from env", async () => {
    process.env.OAUTH_STATE_KEY = "dev-key";
    process.env.SHOPIFY_CLIENT_ID = "cid";
    process.env.SHOPIFY_CLIENT_SECRET = "csec";
    process.env.SHOPIFY_REDIRECT_URL = "http://localhost:3001/api/integrations/shopify/callback";
    const { getOAuthStateKey, getShopifyAppConfig } = await import("../platform-config.js");
    expect(await getOAuthStateKey()).toBe("dev-key");
    expect(await getShopifyAppConfig()).toEqual({
      clientId: "cid",
      clientSecret: "csec",
      redirectUrl: "http://localhost:3001/api/integrations/shopify/callback",
    });
    expect(getPlatformSecretJson).not.toHaveBeenCalled();
  });
});

describe("platform-config (prod)", () => {
  it("reads shopify clientId/secret from Secrets Manager, redirect from env", async () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = "api";
    process.env.SHOPIFY_REDIRECT_URL = "https://api.nova/api/integrations/shopify/callback";
    getPlatformSecretJson.mockResolvedValueOnce({ clientId: "PCID", clientSecret: "PSEC" });
    const { getShopifyAppConfig } = await import("../platform-config.js");
    expect(await getShopifyAppConfig()).toEqual({
      clientId: "PCID",
      clientSecret: "PSEC",
      redirectUrl: "https://api.nova/api/integrations/shopify/callback",
    });
    expect(getPlatformSecretJson).toHaveBeenCalledWith("shopify-app");
  });

  it("memoizes the platform secret (one fetch across calls)", async () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = "api";
    process.env.SHOPIFY_REDIRECT_URL = "https://api.nova/cb";
    getPlatformSecretJson.mockResolvedValue({ clientId: "PCID", clientSecret: "PSEC" });
    const { getShopifyAppConfig } = await import("../platform-config.js");
    await getShopifyAppConfig();
    await getShopifyAppConfig();
    expect(getPlatformSecretJson).toHaveBeenCalledTimes(1);
  });
});
