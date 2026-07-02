import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, organizations, users, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

const admin = {
  signUp: vi.fn(),
  confirmSignUp: vi.fn(),
  adminSetOrgAttributes: vi.fn(),
  adminAddToGroup: vi.fn(),
  adminDeleteUser: vi.fn(),
  adminUserExists: vi.fn(),
};
class UsernameExistsException extends Error {}
class CodeMismatchException extends Error {}
class ExpiredCodeException extends Error {}
class LimitExceededException extends Error {}
vi.mock("../../lib/cognito-admin.js", () => ({
  ...admin,
  UsernameExistsException,
  CodeMismatchException,
  ExpiredCodeException,
  LimitExceededException,
}));

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };
const db = createDb(process.env.DATABASE_URL!);

async function makeApp() {
  const { default: signupRoutes } = await import("../signup.js");
  const app = new Hono<Env>();
  app.use("/api/*", async (c, next) => { c.set("db", db); await next(); });
  app.route("/api/signup", signupRoutes);
  return app;
}

const EMAIL = "signup-test@example.com";

async function cleanup() {
  // delete under a tenant context so RLS DELETE policies permit it
  const rows = await db.select().from(organizations).where(eq(organizations.name, "SignupTest Co"));
  for (const org of rows) {
    await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], org.id);
      await tx.delete(users).where(eq(users.orgId, org.id));
      await tx.delete(organizations).where(eq(organizations.id, org.id));
    });
  }
}

beforeEach(() => { for (const f of Object.values(admin)) f.mockReset(); });
afterEach(cleanup);

describe("POST /api/signup", () => {
  it("creates org(onboarding) + owner user and sets custom claims", async () => {
    admin.adminUserExists.mockResolvedValueOnce(false);
    admin.signUp.mockResolvedValueOnce({ sub: "sub-signup-1" });
    admin.adminSetOrgAttributes.mockResolvedValueOnce(undefined);
    admin.adminAddToGroup.mockResolvedValueOnce(undefined);

    const app = await makeApp();
    const res = await app.request("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Ada", lastName: "Lovelace", company: "SignupTest Co", email: EMAIL, password: "Str0ng!pass" }),
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.orgId).toBeTruthy();

    const [org] = await db.select().from(organizations).where(eq(organizations.id, body.orgId));
    expect(org.status).toBe("onboarding");
    expect(org.name).toBe("SignupTest Co");

    expect(admin.adminSetOrgAttributes).toHaveBeenCalledWith(EMAIL, body.orgId, "owner");
    expect(admin.adminAddToGroup).toHaveBeenCalledWith(EMAIL, "owner");

    const [u] = await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], body.orgId);
      return tx.select().from(users).where(eq(users.orgId, body.orgId));
    });
    expect(u.cognitoSub).toBe("sub-signup-1");
    expect(u.role).toBe("owner");
  });

  it("returns 409 with no org created when adminUserExists precheck finds an existing account", async () => {
    admin.adminUserExists.mockResolvedValueOnce(true);

    const app = await makeApp();
    const res = await app.request("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Ada", lastName: "Lovelace", company: "SignupTest Co", email: EMAIL, password: "Str0ng!pass" }),
    });

    expect(res.status).toBe(409);
    const rows = await db.select().from(organizations).where(eq(organizations.name, "SignupTest Co"));
    expect(rows).toHaveLength(0); // precheck short-circuited before the org insert
    expect(admin.signUp).not.toHaveBeenCalled();
  });

  it("rolls back the org and returns 409 when signUp throws UsernameExistsException (narrow race: precheck passed, Cognito then reports the user exists)", async () => {
    admin.adminUserExists.mockResolvedValueOnce(false);
    admin.signUp.mockRejectedValueOnce(new UsernameExistsException("exists"));

    const app = await makeApp();
    const res = await app.request("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Ada", lastName: "Lovelace", company: "SignupTest Co", email: EMAIL, password: "Str0ng!pass" }),
    });

    expect(res.status).toBe(409);
    const rows = await db.select().from(organizations).where(eq(organizations.name, "SignupTest Co"));
    expect(rows).toHaveLength(0); // org was rolled back
    expect(admin.adminDeleteUser).not.toHaveBeenCalled(); // failed before the user existed
  });
});

describe("POST /api/signup/confirm", () => {
  it("confirms with a 6-digit code", async () => {
    admin.confirmSignUp.mockResolvedValueOnce(undefined);
    const app = await makeApp();
    const res = await app.request("/api/signup/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, code: "123456" }),
    });
    expect(res.status).toBe(200);
    expect(admin.confirmSignUp).toHaveBeenCalledWith(EMAIL, "123456");
  });

  it("maps CodeMismatchException to 400 invalid_code", async () => {
    admin.confirmSignUp.mockRejectedValueOnce(new CodeMismatchException("bad code"));
    const app = await makeApp();
    const res = await app.request("/api/signup/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, code: "000000" }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("invalid_code");
  });
});
