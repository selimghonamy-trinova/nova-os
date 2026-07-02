import type { MiddlewareHandler } from "hono";
import { ROLE_PERMISSIONS } from "@nova-os/shared";
import type { AuthClaims } from "./types.js";
import type { VerifyToken } from "./verifier.js";

export type HonoEnv = {
  Variables: {
    claims: AuthClaims;
  };
};

export function authMiddleware(verify: VerifyToken): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader) {
      return c.json(
        { error: "Unauthorized", message: "Missing Authorization header", correlationId: crypto.randomUUID() },
        401
      );
    }
    try {
      const token = authHeader.replace(/^Bearer\s+/i, "");
      const claims = await verify(token);
      c.set("claims", claims);
      await next();
    } catch {
      return c.json(
        { error: "Unauthorized", message: "Invalid token", correlationId: crypto.randomUUID() },
        401
      );
    }
  };
}

export function requireRole(
  resource: string,
  access: "r" | "rw"
): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const claims = c.get("claims");
    const permission = ROLE_PERMISSIONS[claims.role]?.[resource];

    if (permission === null || permission === undefined) {
      return c.json({ error: "Forbidden", message: `Role '${claims.role}' cannot access '${resource}'`, correlationId: crypto.randomUUID() }, 403);
    }

    if (access === "rw" && permission === "r") {
      return c.json({ error: "Forbidden", message: `Role '${claims.role}' has read-only access to '${resource}'`, correlationId: crypto.randomUUID() }, 403);
    }

    await next();
  };
}
