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
  UsernameExistsException,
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

  // 1. Create the tenant (permissive org_insert policy allows this with no context).
  const [org] = await db
    .insert(organizations)
    .values({ name: company, status: "onboarding" })
    .returning();

  try {
    // 2. Cognito self-signup (public web client).
    const { sub } = await signUp(email, password, firstName, lastName);

    try {
      // 3. Backend-only claims + group.
      await adminSetOrgAttributes(email, org.id, "owner");
      await adminAddToGroup(email, "owner");

      // 4. Owner users row, inside the RLS bootstrap tx.
      await db.transaction(async (tx) => {
        await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], org.id);
        await tx.insert(users).values({
          orgId: org.id,
          cognitoSub: sub,
          email,
          firstName,
          lastName,
          role: "owner",
        });
      });
    } catch (inner) {
      // User exists in Cognito but provisioning failed — remove it, then the org.
      await adminDeleteUser(email).catch(() => {});
      throw inner;
    }
  } catch (err) {
    await deleteOrg(db, org.id).catch(() => {});
    if (err instanceof UsernameExistsException) {
      return c.json({ error: "conflict", message: "An account with this email already exists" }, 409);
    }
    throw err; // bubbles to error-handler (500 + correlationId)
  }

  return c.json({ orgId: org.id, email }, 201);
});

app.post("/confirm", async (c) => {
  const { email, code } = confirmSignupSchema.parse(await c.req.json());
  await confirmSignUp(email, code);
  return c.json({ confirmed: true });
});

export default app;
