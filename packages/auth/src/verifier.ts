import { createRemoteJWKSet, jwtVerify } from "jose";
import type { CryptoKey, JWTVerifyGetKey } from "jose";
import type { UserRole } from "@nova-os/shared";
import type { AuthClaims } from "./types.js";

export type VerifyToken = (token: string) => Promise<AuthClaims>;

export interface CognitoVerifierConfig {
  region: string;
  userPoolId: string;
  clientId: string;
  /** Injectable key source (tests pass a public key); defaults to the pool's remote JWKS. */
  keySource?: CryptoKey | JWTVerifyGetKey;
}

export function createCognitoVerifier(config: CognitoVerifierConfig): VerifyToken {
  const issuer = `https://cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}`;
  const keySource: CryptoKey | JWTVerifyGetKey =
    config.keySource ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

  return async function verify(token: string): Promise<AuthClaims> {
    const verifyOptions = { issuer, audience: config.clientId };
    const { payload } =
      typeof keySource === "function"
        ? await jwtVerify(token, keySource, verifyOptions)
        : await jwtVerify(token, keySource, verifyOptions);
    if (payload.token_use !== "id") {
      throw new Error("Expected an ID token (token_use=id)");
    }
    const orgId = payload["custom:org_id"];
    const role = payload["custom:role"] as UserRole | undefined;
    const sub = payload.sub;
    const email = typeof payload.email === "string" ? payload.email : "";
    if (typeof orgId !== "string" || !role || typeof sub !== "string") {
      throw new Error("Missing required claims: sub, custom:org_id, custom:role");
    }
    return { sub, orgId, role, email };
  };
}
