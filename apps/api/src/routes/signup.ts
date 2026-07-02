import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";
import { signupSchema, confirmSignupSchema } from "@nova-os/shared";
import {
  signUp,
  confirmSignUp,
  adminSetOrgAttributes,
  adminAddToGroup,
  adminDeleteUser,
  adminUserExists,
  UsernameExistsException,
  CodeMismatchException,
  ExpiredCodeException,
  LimitExceededException,
} from "../lib/cognito-admin.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

async function deleteOrg(db: Database, orgId: string): Promise<void> {
  // Org DELETE is RLS-restricted to the current tenant, so set context first.
  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.delete(organizations).where(eq(organizations.id, orgId));
  });
}

app.post("/", async (c) => {
  const db = c.get("db");
  const { firstName, lastName, company, email, password } = signupSchema.parse(await c.req.json());

  // Precheck: Cognito SignUp does NOT throw for an existing *unconfirmed* user —
  // it silently resends the code and returns the same sub. Without this check, a
  // double-submit-before-confirm would create a second org, collide on the
  // `cognitoSub` unique constraint, and the rollback below would delete the
  // Cognito user shared with the first (still-orphaned) org. This narrows but
  // does not close the race — see report follow-up note.
  if (await adminUserExists(email)) {
    return c.json({ error: "conflict", message: "An account with this email already exists" }, 409);
  }

  // 1. Create the tenant (permissive org_insert policy allows this with no context).
  // Generate the id in app code and skip `.returning()`: under prod FORCE RLS,
  // RETURNING re-applies the org_isolation SELECT policy to the inserted row,
  // and with no app.current_org set yet that row is invisible, so the insert
  // throws even though it wrote successfully. The plain INSERT (no RETURNING)
  // only needs the permissive WITH CHECK (true) org_insert policy to pass.
  const orgId = crypto.randomUUID();
  await db.insert(organizations).values({ id: orgId, name: company, status: "onboarding" });

  try {
    // 2. Cognito self-signup (public web client).
    const { sub } = await signUp(email, password, firstName, lastName);

    try {
      // 3. Backend-only claims + group.
      await adminSetOrgAttributes(email, orgId, "owner");
      await adminAddToGroup(email, "owner");

      // 4. Owner users row, inside the RLS bootstrap tx.
      await db.transaction(async (tx) => {
        await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
        await tx.insert(users).values({
          orgId,
          cognitoSub: sub,
          email,
          firstName,
          lastName,
          role: "owner",
        });
      });
    } catch (inner) {
      // User exists in Cognito but provisioning failed — remove it, then the org.
      await adminDeleteUser(email).catch((e) =>
        console.error("signup rollback failed: adminDeleteUser", { orgId, email, error: e })
      );
      throw inner;
    }
  } catch (err) {
    await deleteOrg(db, orgId).catch((e) =>
      console.error("signup rollback failed: deleteOrg", { orgId, email, error: e })
    );
    if (err instanceof UsernameExistsException) {
      return c.json({ error: "conflict", message: "An account with this email already exists" }, 409);
    }
    throw err; // bubbles to error-handler (500 + correlationId)
  }

  return c.json({ orgId, email }, 201);
});

app.post("/confirm", async (c) => {
  const { email, code } = confirmSignupSchema.parse(await c.req.json());
  try {
    await confirmSignUp(email, code);
  } catch (err) {
    if (err instanceof CodeMismatchException || err instanceof ExpiredCodeException) {
      return c.json({ error: "invalid_code", message: "The confirmation code is invalid or has expired" }, 400);
    }
    if (err instanceof LimitExceededException) {
      return c.json({ error: "rate_limited", message: "Too many attempts — please try again later" }, 429);
    }
    throw err; // bubbles to error-handler (500 + correlationId)
  }
  return c.json({ confirmed: true });
});

export default app;
