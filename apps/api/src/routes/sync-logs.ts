import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import { syncLog } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("settings:sync", "r"), async (c) => {
  const db = c.get("db");
  const source = c.req.query("source");
  const status = c.req.query("status");
  const limit = Math.min(Number(c.req.query("limit") || 50), 200);

  let query = db.select().from(syncLog).$dynamic();

  if (source) query = query.where(eq(syncLog.source, source as "shopify" | "bosta" | "meta"));
  if (status) query = query.where(eq(syncLog.status, status));

  const data = await query.orderBy(desc(syncLog.startedAt)).limit(limit);

  return c.json({ data });
});

app.post("/force-sync", requireRole("settings:sync", "rw"), async (c) => {
  // Placeholder — actual sync trigger would need EventBridge invocation
  return c.json({ message: "Sync triggered", status: "accepted" }, 202);
});

export default app;
