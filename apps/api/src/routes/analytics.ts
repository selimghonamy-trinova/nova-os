import { Hono } from "hono";
import { and, gte, lte, desc, sql, eq } from "drizzle-orm";
import {
  orders,
  orderLineItems,
  shipments,
  refundsReturns,
  adInsights,
  adCampaigns,
} from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

/**
 * Real-time overview computed directly from orders — no cron, no delay.
 * Returns KPIs, a daily timeseries, and breakdowns for the dashboard.
 */
app.get("/overview", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00+03:00`);
  const toDate = new Date(`${to}T23:59:59+03:00`);
  const range = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));

  // Headline KPIs
  const [kpi] = await db
    .select({
      totalOrders: sql<string>`count(*)`,
      totalRevenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
      totalDiscounts: sql<string>`coalesce(sum(${orders.totalDiscounts}), 0)`,
      totalShipping: sql<string>`coalesce(sum(${orders.totalShipping}), 0)`,
      avgOrderValue: sql<string>`coalesce(avg(${orders.totalPrice}), 0)`,
      paidOrders: sql<string>`count(*) filter (where ${orders.financialStatus} = 'paid')`,
      pendingOrders: sql<string>`count(*) filter (where ${orders.financialStatus} = 'pending')`,
      uniqueCustomers: sql<string>`count(distinct ${orders.customerEmail})`,
    })
    .from(orders)
    .where(range);

  // Daily timeseries for charts
  const daily = await db
    .select({
      date: sql<string>`to_char(${orders.placedAt}, 'YYYY-MM-DD')`,
      orders: sql<string>`count(*)`,
      revenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
      fulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'fulfilled')`,
      unfulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} is null or ${orders.fulfillmentStatus} = 'unfulfilled')`,
      partial: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'partial')`,
    })
    .from(orders)
    .where(range)
    .groupBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`);

  // Fulfillment + payment breakdowns
  const [fulfillment] = await db
    .select({
      fulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'fulfilled')`,
      unfulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} is null or ${orders.fulfillmentStatus} = 'unfulfilled')`,
      partial: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'partial')`,
    })
    .from(orders)
    .where(range);

  // Returns / refunds in range
  const [returns] = await db
    .select({
      count: sql<string>`count(*)`,
      amount: sql<string>`coalesce(sum(${refundsReturns.amount}), 0)`,
    })
    .from(refundsReturns)
    .where(and(gte(refundsReturns.refundedAt, fromDate), lte(refundsReturns.refundedAt, toDate)));

  // Shipping status breakdown (current snapshot)
  const shippingBreakdown = await db
    .select({
      status: shipments.status,
      count: sql<string>`count(*)`,
      codExpected: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
      codCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
    })
    .from(shipments)
    .groupBy(shipments.status);

  const totalOrders = Number(kpi.totalOrders);
  const returnRate = totalOrders > 0 ? Number(returns.count) / totalOrders : 0;

  return c.json({
    kpis: {
      totalOrders,
      totalRevenue: kpi.totalRevenue,
      totalDiscounts: kpi.totalDiscounts,
      totalShipping: kpi.totalShipping,
      avgOrderValue: kpi.avgOrderValue,
      paidOrders: Number(kpi.paidOrders),
      pendingOrders: Number(kpi.pendingOrders),
      uniqueCustomers: Number(kpi.uniqueCustomers),
      returnCount: Number(returns.count),
      returnAmount: returns.amount,
      returnRate,
    },
    daily,
    fulfillment,
    shipping: shippingBreakdown,
  });
});

/** Top products by revenue, computed from line items. */
app.get("/products", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00+03:00`);
  const toDate = new Date(`${to}T23:59:59+03:00`);

  const rows = await db
    .select({
      title: orderLineItems.title,
      sku: orderLineItems.sku,
      unitsSold: sql<string>`coalesce(sum(${orderLineItems.quantity}), 0)`,
      revenue: sql<string>`coalesce(sum(${orderLineItems.totalPrice}), 0)`,
      orderCount: sql<string>`count(distinct ${orderLineItems.orderId})`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate)))
    .groupBy(orderLineItems.title, orderLineItems.sku)
    .orderBy(desc(sql`sum(${orderLineItems.totalPrice})`))
    .limit(50);

  return c.json({ data: rows });
});

/** Meta ads insights (empty until Meta is connected). */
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
