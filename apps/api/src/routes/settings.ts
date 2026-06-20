import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, users } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";
import { z } from "zod";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/org", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const [org] = await db.select({
    id: organizations.id,
    name: organizations.name,
    shopifyDomain: organizations.shopifyDomain,
    metaAdAccountId: organizations.metaAdAccountId,
    status: organizations.status,
    createdAt: organizations.createdAt,
  }).from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);

  return c.json(org);
});

app.get("/users", requireRole("settings:users", "rw"), async (c) => {
  const db = c.get("db");
  const userList = await db.select().from(users);
  return c.json({ data: userList });
});

app.patch("/users/:id/role", requireRole("settings:users", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const { role } = z.object({ role: z.enum(["owner", "operations", "finance", "viewer"]) }).parse(await c.req.json());

  const [updated] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "User not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

export default app;
