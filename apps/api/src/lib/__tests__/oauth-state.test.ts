import { describe, it, expect } from "vitest";
import { signState, verifyState } from "../oauth-state.js";

const KEY = "test-hmac-key-please-rotate";

describe("oauth-state", () => {
  it("round-trips the orgId", () => {
    const s = signState("org-123", KEY);
    expect(verifyState(s, KEY)).toEqual({ orgId: "org-123" });
  });

  it("rejects a tampered payload", () => {
    const s = signState("org-123", KEY);
    const [, sig] = s.split(".");
    const forged = Buffer.from(JSON.stringify({ orgId: "org-evil", nonce: "x", iat: Date.now() })).toString("base64url");
    expect(() => verifyState(`${forged}.${sig}`, KEY)).toThrow();
  });

  it("rejects a wrong key", () => {
    const s = signState("org-123", KEY);
    expect(() => verifyState(s, "wrong-key")).toThrow();
  });

  it("rejects an expired state", () => {
    const s = signState("org-123", KEY);
    expect(() => verifyState(s, KEY, -1)).toThrow(/expired/i);
  });

  it("rejects malformed input", () => {
    expect(() => verifyState("garbage", KEY)).toThrow();
  });
});
