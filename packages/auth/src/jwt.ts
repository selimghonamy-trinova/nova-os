import type { AuthClaims } from "./types.js";
import type { UserRole } from "@nova-os/shared";

export function extractClaims(authHeader: string): AuthClaims {
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid JWT format");

  const payload = JSON.parse(
    Buffer.from(parts[1], "base64url").toString("utf-8")
  );

  const orgId = payload["custom:org_id"];
  const role = payload["custom:role"] as UserRole;
  const sub = payload.sub as string;
  const email = (payload.email ?? "") as string;

  if (!orgId || !role || !sub) {
    throw new Error("Missing required JWT claims: sub, custom:org_id, custom:role");
  }

  return { sub, orgId, role, email };
}
