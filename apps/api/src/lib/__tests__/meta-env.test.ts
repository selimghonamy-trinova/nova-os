import { afterEach, describe, expect, it, vi } from "vitest";
import { metaCreds } from "../meta-env.js";

afterEach(() => vi.unstubAllEnvs());

describe("metaCreds", () => {
  it("prefers process.env when both are set", () => {
    vi.stubEnv("META_ACCESS_TOKEN", "tok-env");
    vi.stubEnv("META_AD_ACCOUNT_ID", "act_123");
    expect(metaCreds()).toEqual({ token: "tok-env", account: "act_123" });
  });

  it("returns strings when env is empty (file fallback is best-effort)", () => {
    vi.stubEnv("META_ACCESS_TOKEN", "");
    vi.stubEnv("META_AD_ACCOUNT_ID", "");
    const r = metaCreds();
    expect(typeof r.token).toBe("string");
    expect(typeof r.account).toBe("string");
  });
});
