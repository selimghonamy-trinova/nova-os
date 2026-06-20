import { Hono } from "hono";
import { and, gte, lte, desc } from "drizzle-orm";
import { dailyMetrics, adInsights, adCampaigns } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/overview", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const metrics = await db
    .select()
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)))
    .orderBy(desc(dailyMetrics.date));

  return c.json({ data: metrics });
});

app.get("/ads", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const insights = await db
    .select()
    .from(adInsights)
    .where(and(gte(adInsights.date, from), lte(adInsights.date, to)))
    .orderBy(desc(adInsights.date));

  const campaigns = await db.select().from(adCampaigns);

  return c.json({ insights, campaigns });
});

export default app;
