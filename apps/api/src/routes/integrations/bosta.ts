import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { BostaClient } from "@nova-os/bosta";
import { bostaKeySchema } from "@nova-os/shared";
import { putOrgSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.post("/", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { apiKey } = bostaKeySchema.parse(await c.req.json());

  // Validate the key with a lightweight authenticated call before storing anything.
  try {
    await new BostaClient(apiKey).getAnalytics();
  } catch {
    return c.json({ error: "invalid_key", message: "Bosta rejected this API key", correlationId: crypto.randomUUID() }, 400);
  }

  const arn = await putOrgSecret(claims.orgId, "bosta", apiKey);
  await db.update(organizations).set({ bostaSecretArn: arn }).where(eq(organizations.id, claims.orgId));
  return c.json({ ok: true });
});

export default app;
