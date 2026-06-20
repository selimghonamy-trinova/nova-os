import { describe, it, expect } from "vitest";
import { extractClaims } from "../jwt.js";

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.fake-signature`;
}

describe("extractClaims", () => {
  it("extracts org_id, role, sub from valid JWT", () => {
    const token = makeJwt({
      sub: "abc-123",
      "custom:org_id": "org-456",
      "custom:role": "owner",
      email: "test@test.com",
    });

    const claims = extractClaims(`Bearer ${token}`);
    expect(claims.sub).toBe("abc-123");
    expect(claims.orgId).toBe("org-456");
    expect(claims.role).toBe("owner");
    expect(claims.email).toBe("test@test.com");
  });

  it("throws on missing org_id", () => {
    const token = makeJwt({ sub: "abc", "custom:role": "owner" });
    expect(() => extractClaims(token)).toThrow("Missing required JWT claims");
  });

  it("throws on invalid JWT format", () => {
    expect(() => extractClaims("not-a-jwt")).toThrow("Invalid JWT format");
  });

  it("handles Bearer prefix case-insensitively", () => {
    const token = makeJwt({
      sub: "abc",
      "custom:org_id": "org",
      "custom:role": "viewer",
    });
    const claims = extractClaims(`bearer ${token}`);
    expect(claims.role).toBe("viewer");
  });
});
