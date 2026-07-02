import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import { authMiddleware, type HonoEnv } from "../guards.js";
import type { AuthClaims } from "../types.js";

const meClaims: AuthClaims = { sub: "u1", orgId: "org-1", role: "owner", email: "a@a.com" };

function appWith(verify: (t: string) => Promise<AuthClaims>) {
  const app = new Hono<HonoEnv>();
  app.use("/p", authMiddleware(verify));
  app.get("/p", (c) => c.json({ claims: c.get("claims") }));
  return app;
}

describe("authMiddleware", () => {
  it("401 when Authorization header is missing", async () => {
    const res = await appWith(async () => meClaims).request("/p");
    expect(res.status).toBe(401);
  });

  it("401 when the verifier rejects", async () => {
    const res = await appWith(async () => {
      throw new Error("bad token");
    }).request("/p", { headers: { Authorization: "Bearer x" } });
    expect(res.status).toBe(401);
  });

  it("sets claims and calls the handler on a valid token", async () => {
    const res = await appWith(async () => meClaims).request("/p", {
      headers: { Authorization: "Bearer good" },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ claims: meClaims });
  });
});
