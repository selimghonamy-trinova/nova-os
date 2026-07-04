import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/status", requireRole("settings", "r"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org) return c.json({ error: "not_found", correlationId: crypto.randomUUID() }, 404);

  const shopifyConnected = !!org.shopifySecretArn;
  const metaConnected = !!org.metaSecretArn;
  const adAccountSelected = !!org.metaAdAccountId;
  const bostaConnected = !!org.bostaSecretArn;

  return c.json({
    shopify: { connected: shopifyConnected, shopDomain: org.shopifyDomain ?? null },
    meta: { connected: metaConnected, adAccountSelected, adAccountId: org.metaAdAccountId ?? null },
    bosta: { connected: bostaConnected },
    canComplete: shopifyConnected && metaConnected && adAccountSelected && bostaConnected,
  });
});

app.patch("/complete", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org) return c.json({ error: "not_found", correlationId: crypto.randomUUID() }, 404);

  if (!org.shopifySecretArn || !org.metaSecretArn || !org.metaAdAccountId || !org.bostaSecretArn) {
    return c.json({ error: "incomplete", message: "Connect Shopify, Meta (with an ad account selected), and Bosta before finishing", correlationId: crypto.randomUUID() }, 400);
  }

  await db.update(organizations).set({ status: "active" }).where(eq(organizations.id, claims.orgId));
  return c.json({ status: "active" });
});

export default app;
