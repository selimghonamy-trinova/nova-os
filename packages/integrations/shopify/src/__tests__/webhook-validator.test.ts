import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyWebhook } from "../webhook-validator.js";

describe("verifyWebhook", () => {
  const secret = "test-secret";

  it("returns true for valid HMAC", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", secret).update(body, "utf-8").digest("base64");
    expect(verifyWebhook(body, hmac, secret)).toBe(true);
  });

  it("returns false for tampered body", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", secret).update(body, "utf-8").digest("base64");
    expect(verifyWebhook('{"id":456}', hmac, secret)).toBe(false);
  });

  it("returns false for wrong secret", () => {
    const body = '{"id":123}';
    const hmac = createHmac("sha256", "wrong-secret").update(body, "utf-8").digest("base64");
    expect(verifyWebhook(body, hmac, secret)).toBe(false);
  });
});
