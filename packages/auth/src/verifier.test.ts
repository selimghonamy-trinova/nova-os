import { describe, it, expect, beforeAll } from "vitest";
import { generateKeyPair, SignJWT } from "jose";
import { createCognitoVerifier } from "./verifier.js";

const REGION = "me-south-1";
const POOL = "me-south-1_TEST123";
const CLIENT = "test-client-id";
const ISSUER = `https://cognito-idp.${REGION}.amazonaws.com/${POOL}`;

describe("createCognitoVerifier", () => {
  let keys: Awaited<ReturnType<typeof generateKeyPair>>;
  beforeAll(async () => {
    keys = await generateKeyPair("RS256");
  });

  function sign(
    claims: Record<string, unknown>,
    over: { aud?: string; iss?: string; exp?: string } = {}
  ) {
    return new SignJWT({ token_use: "id", ...claims })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject((claims.sub as string) ?? "user-sub")
      .setIssuer(over.iss ?? ISSUER)
      .setAudience(over.aud ?? CLIENT)
      .setExpirationTime(over.exp ?? "1h")
      .sign(keys.privateKey);
  }

  const verify = () =>
    createCognitoVerifier({ region: REGION, userPoolId: POOL, clientId: CLIENT, keySource: keys.publicKey });

  it("verifies a valid ID token and maps claims", async () => {
    const token = await sign({ "custom:org_id": "org-1", "custom:role": "owner", email: "a@a.com", sub: "u1" });
    expect(await verify()(token)).toEqual({ sub: "u1", orgId: "org-1", role: "owner", email: "a@a.com" });
  });

  it("defaults email to empty string when absent", async () => {
    const token = await sign({ "custom:org_id": "org-1", "custom:role": "owner", sub: "u1" });
    expect((await verify()(token)).email).toBe("");
  });

  it("rejects a wrong audience", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1" }, { aud: "other" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a wrong issuer", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1" }, { iss: "https://evil" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a bad signature (different key)", async () => {
    const other = await generateKeyPair("RS256");
    const token = await new SignJWT({ token_use: "id", "custom:org_id": "o", "custom:role": "owner" })
      .setProtectedHeader({ alg: "RS256" }).setSubject("u1").setIssuer(ISSUER).setAudience(CLIENT).setExpirationTime("1h")
      .sign(other.privateKey);
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a non-id token (token_use=access)", async () => {
    const token = await sign({ "custom:org_id": "o", "custom:role": "owner", sub: "u1", token_use: "access" });
    await expect(verify()(token)).rejects.toThrow();
  });

  it("rejects a token missing custom:org_id", async () => {
    const token = await sign({ "custom:role": "owner", sub: "u1" });
    await expect(verify()(token)).rejects.toThrow();
  });
});
