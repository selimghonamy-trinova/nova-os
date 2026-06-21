import { Hono } from "hono";
import { and, gte, lte, sql, eq } from "drizzle-orm";
import {
  orders,
  orderLineItems,
  costInputs,
  shipments,
  refundsReturns,
  adInsights,
  expenses,
  employees,
} from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

/**
 * Real-time P&L computed from orders, refunds, COGS, ad spend, expenses and salaries.
 */
app.get("/pnl", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00Z`);
  const toDate = new Date(`${to}T23:59:59Z`);
  const orderRange = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));

  // Revenue side
  const [rev] = await db
    .select({
      grossSales: sql<string>`coalesce(sum(${orders.subtotalPrice}), 0)`,
      discounts: sql<string>`coalesce(sum(${orders.totalDiscounts}), 0)`,
      shippingCharged: sql<string>`coalesce(sum(${orders.totalShipping}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
    })
    .from(orders)
    .where(orderRange);

  // Returns & refunds
  const [ret] = await db
    .select({ amount: sql<string>`coalesce(sum(${refundsReturns.amount}), 0)` })
    .from(refundsReturns)
    .where(and(gte(refundsReturns.refundedAt, fromDate), lte(refundsReturns.refundedAt, toDate)));

  // COGS — latest cost per variant × quantity sold
  const [cogsRow] = await db
    .select({
      cogs: sql<string>`coalesce(sum(${orderLineItems.quantity} * coalesce(${costInputs.unitCost}, 0)), 0)`,
      packaging: sql<string>`coalesce(sum(${orderLineItems.quantity} * coalesce(${costInputs.packagingCost}, 0)), 0)`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .leftJoin(costInputs, eq(costInputs.variantId, orderLineItems.variantId))
    .where(orderRange);

  // Bosta shipping cost (actual, from zone-based rates)
  const [ship] = await db
    .select({
      shippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}), 0)`,
      deliveryCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} = 'send'), 0)`,
      returnCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} != 'send'), 0)`,
      deliveredCount: sql<string>`count(*) filter (where ${shipments.status} = 'delivered')`,
      returnedCount: sql<string>`count(*) filter (where ${shipments.status} = 'returned')`,
    })
    .from(shipments);

  // Ad spend
  const [ads] = await db
    .select({ spend: sql<string>`coalesce(sum(${adInsights.spend}), 0)` })
    .from(adInsights)
    .where(and(gte(adInsights.date, from), lte(adInsights.date, to)));

  // Expenses by category in range
  const expenseRows = await db
    .select({
      category: expenses.category,
      total: sql<string>`coalesce(sum(${expenses.amount}), 0)`,
    })
    .from(expenses)
    .where(and(gte(expenses.date, from), lte(expenses.date, to)))
    .groupBy(expenses.category);

  // Salaries (monthly active payroll)
  const [payroll] = await db
    .select({
      total: sql<string>`coalesce(sum(${employees.baseSalary} + ${employees.allowances}), 0)`,
    })
    .from(employees)
    .where(eq(employees.isActive, true));

  // Daily revenue timeseries for chart
  const daily = await db
    .select({
      date: sql<string>`to_char(${orders.placedAt}, 'YYYY-MM-DD')`,
      revenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
      orders: sql<string>`count(*)`,
    })
    .from(orders)
    .where(orderRange)
    .groupBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`);

  const expensesByCategory = Object.fromEntries(
    expenseRows.map((e) => [e.category, e.total])
  );

  const marketingExtra =
    Number(expensesByCategory.photo_shoot || 0) +
    Number(expensesByCategory.content_creation || 0) +
    Number(expensesByCategory.pr_influencer || 0);

  const operatingExtra =
    Number(payroll.total) +
    Number(expensesByCategory.subscription || 0) +
    Number(expensesByCategory.other || 0);

  const netRevenue = Number(rev.totalRevenue) - Number(ret.amount);
  const cogsTotal = Number(cogsRow.cogs) + Number(cogsRow.packaging) + Number(ship.shippingCost);
  const grossProfit = netRevenue - cogsTotal;
  const totalMarketing = Number(ads.spend) + marketingExtra;
  const netProfit = grossProfit - totalMarketing - operatingExtra;

  return c.json({
    revenue: {
      grossSales: rev.grossSales,
      discounts: rev.discounts,
      returns: ret.amount,
      shippingCharged: rev.shippingCharged,
      netRevenue,
    },
    cogs: {
      productCost: cogsRow.cogs,
      packaging: cogsRow.packaging,
      shipping: ship.shippingCost,
      shippingDelivery: ship.deliveryCost,
      shippingReturns: ship.returnCost,
      deliveredShipments: Number(ship.deliveredCount),
      returnedShipments: Number(ship.returnedCount),
      total: cogsTotal,
    },
    marketing: {
      adSpend: ads.spend,
      photoShoot: expensesByCategory.photo_shoot || "0",
      contentCreation: expensesByCategory.content_creation || "0",
      prInfluencer: expensesByCategory.pr_influencer || "0",
      total: totalMarketing,
    },
    operating: {
      salaries: payroll.total,
      subscriptions: expensesByCategory.subscription || "0",
      other: expensesByCategory.other || "0",
      total: operatingExtra,
    },
    grossProfit,
    netProfit,
    grossMargin: netRevenue > 0 ? grossProfit / netRevenue : 0,
    netMargin: netRevenue > 0 ? netProfit / netRevenue : 0,
    daily,
  });
});

/** COD reconciliation + returns summary, computed from shipments and refunds. */
app.get("/cod", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");

  const [cod] = await db
    .select({
      totalExpected: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
      totalCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
      outstanding: sql<string>`coalesce(sum(${shipments.codAmount}) - sum(${shipments.codCollected}), 0)`,
    })
    .from(shipments);

  const [returns] = await db
    .select({
      count: sql<string>`count(*)`,
      amount: sql<string>`coalesce(sum(${refundsReturns.amount}), 0)`,
    })
    .from(refundsReturns);

  // Outstanding shipments (cod not fully collected)
  const outstanding = await db
    .select({
      id: shipments.id,
      trackingNumber: shipments.bostaTrackingNumber,
      status: shipments.status,
      codAmount: shipments.codAmount,
      codCollected: shipments.codCollected,
    })
    .from(shipments)
    .where(sql`${shipments.codCollected} < ${shipments.codAmount}`)
    .orderBy(sql`(${shipments.codAmount} - ${shipments.codCollected}) desc`)
    .limit(100);

  return c.json({
    cod: cod ?? { totalExpected: "0", totalCollected: "0", outstanding: "0" },
    returns: returns ?? { count: "0", amount: "0" },
    outstanding,
  });
});

export default app;
