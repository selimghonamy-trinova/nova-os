import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const [org] = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      status: organizations.status,
      shopifySecretArn: organizations.shopifySecretArn,
      metaSecretArn: organizations.metaSecretArn,
      bostaSecretArn: organizations.bostaSecretArn,
    })
    .from(organizations)
    .where(eq(organizations.id, claims.orgId))
    .limit(1);

  const [user] = await db
    .select({
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.cognitoSub, claims.sub))
    .limit(1);

  if (!org || !user) {
    return c.json(
      { error: "Not Found", message: "User or org not found", correlationId: crypto.randomUUID() },
      404
    );
  }

  return c.json({
    user,
    org: { id: org.id, name: org.name, status: org.status },
    integrations: {
      shopify: !!org.shopifySecretArn,
      meta: !!org.metaSecretArn,
      bosta: !!org.bostaSecretArn,
    },
  });
});

export default app;
