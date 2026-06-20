import type { MiddlewareHandler } from "hono";
import type { HonoEnv } from "@nova-os/auth";

export const devAuthMiddleware: MiddlewareHandler<HonoEnv> = async (c, next) => {
  c.set("claims", {
    sub: "dev-user",
    orgId: "00000000-0000-0000-0000-000000000001",
    role: "owner",
    email: "owner@azalee.com",
  });
  await next();
};
