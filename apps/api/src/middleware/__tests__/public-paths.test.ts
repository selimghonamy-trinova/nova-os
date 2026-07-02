import { describe, it, expect } from "vitest";
import { isPublicPath } from "../public-paths.js";

describe("isPublicPath", () => {
  it("treats signup + confirm as public", () => {
    expect(isPublicPath("/api/signup")).toBe(true);
    expect(isPublicPath("/api/signup/confirm")).toBe(true);
  });

  it("treats the OAuth callbacks as public", () => {
    expect(isPublicPath("/api/integrations/shopify/callback")).toBe(true);
    expect(isPublicPath("/api/integrations/meta/callback")).toBe(true);
    expect(isPublicPath("/api/integrations/meta/callback?code=abc&state=xyz")).toBe(true);
  });

  it("treats authenticated + connect-initiator routes as private", () => {
    expect(isPublicPath("/api/orders")).toBe(false);
    expect(isPublicPath("/api/me")).toBe(false);
    expect(isPublicPath("/api/integrations/shopify/install")).toBe(false);
    expect(isPublicPath("/api/signups")).toBe(false); // no accidental prefix match
  });
});
