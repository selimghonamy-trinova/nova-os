import { Hono } from "hono";
import { and, gte, lte, desc, sql } from "drizzle-orm";
import { dailyMetrics, shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/pnl", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());

  const metrics = await db
    .select()
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)))
    .orderBy(desc(dailyMetrics.date));

  const totals = await db
    .select({
      totalRevenue: sql<string>`sum(${dailyMetrics.totalRevenue})`,
      totalCogs: sql<string>`sum(${dailyMetrics.totalCogs})`,
      totalShipping: sql<string>`sum(${dailyMetrics.totalShippingCost})`,
      totalAdSpend: sql<string>`sum(${dailyMetrics.totalAdSpend})`,
      grossProfit: sql<string>`sum(${dailyMetrics.grossProfit})`,
      netProfit: sql<string>`sum(${dailyMetrics.netProfit})`,
    })
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)));

  return c.json({ daily: metrics, totals: totals[0] });
});

app.get("/cod", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");

  const codSummary = await db
    .select({
      totalExpected: sql<string>`sum(${shipments.codAmount})`,
      totalCollected: sql<string>`sum(${shipments.codCollected})`,
      outstanding: sql<string>`sum(${shipments.codAmount}) - sum(${shipments.codCollected})`,
    })
    .from(shipments);

  return c.json(codSummary[0]);
});

export default app;
