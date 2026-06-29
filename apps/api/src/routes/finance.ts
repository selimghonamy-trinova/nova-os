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

app.get("/pnl", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00+03:00`);
  const toDate = new Date(`${to}T23:59:59+03:00`);
  const orderRange = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));

  // ── SHOPIFY: Orders ──
  const [rev] = await db
    .select({
      totalOrders: sql<string>`count(*)`,
      grossSales: sql<string>`coalesce(sum(${orders.subtotalPrice}), 0)`,
      discounts: sql<string>`coalesce(sum(${orders.totalDiscounts}), 0)`,
      shippingCharged: sql<string>`coalesce(sum(${orders.totalShipping}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
      paidOrders: sql<string>`count(*) filter (where ${orders.financialStatus} = 'paid')`,
      pendingOrders: sql<string>`count(*) filter (where ${orders.financialStatus} = 'pending')`,
      fulfilledOrders: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'fulfilled')`,
      unfulfilledOrders: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} is null or ${orders.fulfillmentStatus} != 'fulfilled')`,
    })
    .from(orders)
    .where(orderRange);

  // ── SHOPIFY: Refunds ──
  const [ret] = await db
    .select({
      count: sql<string>`count(*)`,
      amount: sql<string>`coalesce(sum(${refundsReturns.amount}), 0)`,
    })
    .from(refundsReturns)
    .where(and(gte(refundsReturns.refundedAt, fromDate), lte(refundsReturns.refundedAt, toDate)));

  // ── ORDER DELIVERY OUTCOMES (from Bosta linked shipments) ──
  // Use subqueries to get correct sums (avoid join multiplication)
  const [successRow] = await db
    .select({
      count: sql<string>`count(*)`,
      value: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
    })
    .from(orders)
    .where(and(orderRange, sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'send' AND s.status = 'delivered')`));

  const [returnRow] = await db
    .select({
      count: sql<string>`count(*)`,
      value: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
    })
    .from(orders)
    .where(and(orderRange, sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'return_to_origin')`));

  const [activeRow] = await db
    .select({
      count: sql<string>`count(*)`,
      value: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
    })
    .from(orders)
    .where(and(orderRange, sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'send' AND s.status IN ('in_transit','pending','picked_up'))`));

  const [shippedRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(orders)
    .where(and(orderRange, sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id})`));

  const outcomes = {
    total_shipped: Number(shippedRow.count),
    successful_count: Number(successRow.count),
    successful_value: Number(successRow.value),
    returned_count: Number(returnRow.count),
    returned_value: Number(returnRow.value),
    active_count: Number(activeRow.count),
    active_value: Number(activeRow.value),
  };

  // ── COGS ── (unit cost × qty sold)
  const [cogsRow] = await db
    .select({
      productCost: sql<string>`coalesce(sum(${orderLineItems.quantity} * coalesce(${costInputs.unitCost}, 0)), 0)`,
      packagingCost: sql<string>`coalesce(sum(${orderLineItems.quantity} * coalesce(${costInputs.packagingCost}, 0)), 0)`,
      shippingCostCogs: sql<string>`coalesce(sum(${orderLineItems.quantity} * coalesce(${costInputs.shippingCost}, 0)), 0)`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .leftJoin(costInputs, eq(costInputs.variantId, orderLineItems.variantId))
    .where(orderRange);

  // ── BOSTA: Shipments in date range ──
  const shipmentRange = and(gte(shipments.bostaCreatedAt, fromDate), lte(shipments.bostaCreatedAt, toDate));
  const [bosta] = await db
    .select({
      totalShipments: sql<string>`count(*)`,
      sendCount: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'send')`,
      deliveredCount: sql<string>`count(*) filter (where ${shipments.status} = 'delivered')`,
      returnedCount: sql<string>`count(*) filter (where ${shipments.status} = 'returned')`,
      inTransitCount: sql<string>`count(*) filter (where ${shipments.status} = 'in_transit')`,
      pendingCount: sql<string>`count(*) filter (where ${shipments.status} = 'pending')`,
      cancelledCount: sql<string>`count(*) filter (where ${shipments.status} = 'cancelled')`,
      pickedUpCount: sql<string>`count(*) filter (where ${shipments.status} = 'picked_up')`,
      rtoCount: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'return_to_origin')`,
      exchangeCount: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'exchange')`,
      customerReturnCount: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'customer_return_pickup')`,
      totalShippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}), 0)`,
      deliveryShippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} = 'send'), 0)`,
      rtoShippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} = 'return_to_origin'), 0)`,
      exchangeShippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} = 'exchange'), 0)`,
      customerReturnShippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}) filter (where ${shipments.shipmentType} = 'customer_return_pickup'), 0)`,
      codExpected: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
      codCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
    })
    .from(shipments)
    .where(shipmentRange);

  // ── Ad spend (from Meta API directly) ──
  let metaAdSpend = 0;
  let metaPurchases = 0;
  try {
    const { readFileSync } = await import("fs");
    const { resolve, dirname } = await import("path");
    const { fileURLToPath } = await import("url");
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
    const envContent = readFileSync(resolve(root, ".env.local"), "utf-8");
    const envMap: Record<string, string> = {};
    for (const l of envContent.split("\n")) { const [k, ...r] = l.split("="); if (k && r.length) envMap[k.trim()] = r.join("=").trim(); }
    const tk = envMap.META_ACCESS_TOKEN || "";
    const acct = envMap.META_AD_ACCOUNT_ID || "";
    if (tk && acct) {
      const tr = encodeURIComponent(JSON.stringify({ since: from, until: to }));
      const res = await fetch(`https://graph.facebook.com/v21.0/${acct}/insights?fields=spend,actions&time_range=${tr}&access_token=${tk}`);
      if (res.ok) {
        const mdata = await res.json();
        for (const row of mdata.data || []) {
          metaAdSpend += Number(row.spend || 0);
          for (const a of row.actions || []) {
            if (["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"].includes(a.action_type)) metaPurchases += Number(a.value);
          }
        }
      }
    }
  } catch {}
  const adSpendTotal = metaAdSpend;

  // ── Expenses ──
  const expenseRows = await db
    .select({
      category: expenses.category,
      total: sql<string>`coalesce(sum(${expenses.amount}), 0)`,
    })
    .from(expenses)
    .where(and(gte(expenses.date, from), lte(expenses.date, to)))
    .groupBy(expenses.category);

  const [totalExpenses] = await db
    .select({ total: sql<string>`coalesce(sum(${expenses.amount}), 0)` })
    .from(expenses)
    .where(and(gte(expenses.date, from), lte(expenses.date, to)));

  // ── Salaries ──
  const [payroll] = await db
    .select({
      total: sql<string>`coalesce(sum(${employees.baseSalary} + ${employees.allowances}), 0)`,
      count: sql<string>`count(*)`,
    })
    .from(employees)
    .where(eq(employees.isActive, true));

  // ── Daily timeseries ──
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

  // ── CALCULATIONS ──
  const expensesByCategory = Object.fromEntries(expenseRows.map((e) => [e.category, e.total]));

  const grossSales = Number(rev.grossSales);
  const totalDiscounts = Number(rev.discounts);
  const shippingCharged = Number(rev.shippingCharged);
  const totalPrice = Number(rev.totalRevenue);
  const refundAmount = Number(ret.amount);

  // Net Sales = Gross Sales - Discounts - Refunds (what Shopify calls "Net sales")
  const netSales = grossSales - totalDiscounts - refundAmount;
  // Total Revenue = Net Sales + Shipping Charged to customer
  const totalRevenue = netSales + shippingCharged;

  // COGS
  const productCost = Number(cogsRow.productCost);
  const packagingCost = Number(cogsRow.packagingCost);
  const shippingCostCogs = Number(cogsRow.shippingCostCogs);

  // Bosta shipping (actual cost we pay)
  const bostaTotal = Number(bosta.totalShippingCost);
  const bostaDelivery = Number(bosta.deliveryShippingCost);
  const bostaRto = Number(bosta.rtoShippingCost);
  const bostaExchange = Number(bosta.exchangeShippingCost);
  const bostaCustomerReturn = Number(bosta.customerReturnShippingCost);

  // Return cleanup costs (cleaning 12 EGP + repackaging 5 EGP per returned order)
  const CLEANING_COST = 12;
  const REPACKAGING_COST = 5;
  const returnCleanupCost = outcomes.returned_count * (CLEANING_COST + REPACKAGING_COST);

  const totalCogs = productCost + packagingCost + shippingCostCogs + bostaTotal + returnCleanupCost;
  const grossProfit = totalRevenue - totalCogs;

  // Marketing
  const adSpend = adSpendTotal;
  const marketingExpenses = Number(expensesByCategory.photo_shoot || 0) + Number(expensesByCategory.content_creation || 0) + Number(expensesByCategory.pr_influencer || 0);
  const totalMarketing = adSpend + marketingExpenses;

  // Operating
  const salaries = Number(payroll.total);
  const subscriptions = Number(expensesByCategory.subscription || 0);
  const otherExpenses = Number(expensesByCategory.other || 0);
  const salaryPayments = Number(expensesByCategory.salary || 0);
  const totalOperating = salaries + subscriptions + otherExpenses + salaryPayments;

  const netProfit = grossProfit - totalMarketing - totalOperating;

  return c.json({
    // Shopify source
    shopify: {
      totalOrders: Number(rev.totalOrders),
      grossSales,
      discounts: totalDiscounts,
      shippingCharged,
      totalPrice,
      refunds: refundAmount,
      refundCount: Number(ret.count),
      paidOrders: Number(rev.paidOrders),
      pendingOrders: Number(rev.pendingOrders),
      fulfilledOrders: Number(rev.fulfilledOrders),
      unfulfilledOrders: Number(rev.unfulfilledOrders),
    },
    // Bosta source
    bosta: {
      totalShipments: Number(bosta.totalShipments),
      sendOrders: Number(bosta.sendCount),
      delivered: Number(bosta.deliveredCount),
      returned: Number(bosta.returnedCount),
      inTransit: Number(bosta.inTransitCount),
      pending: Number(bosta.pendingCount),
      pickedUp: Number(bosta.pickedUpCount),
      cancelled: Number(bosta.cancelledCount),
      rto: Number(bosta.rtoCount),
      exchanges: Number(bosta.exchangeCount),
      customerReturns: Number(bosta.customerReturnCount),
      successRate: Number(bosta.sendCount) > 0 ? Number(bosta.deliveredCount) / Number(bosta.sendCount) : 0,
      failRate: Number(bosta.totalShipments) > 0 ? (Number(bosta.returnedCount) + Number(bosta.cancelledCount)) / Number(bosta.totalShipments) : 0,
      shippingCost: {
        total: bostaTotal,
        delivery: bostaDelivery,
        rto: bostaRto,
        exchange: bostaExchange,
        customerReturn: bostaCustomerReturn,
        perDelivery: Number(bosta.deliveredCount) > 0 ? bostaDelivery / Number(bosta.deliveredCount) : 0,
      },
      cod: {
        expected: Number(bosta.codExpected),
        collected: Number(bosta.codCollected),
        outstanding: Number(bosta.codExpected) - Number(bosta.codCollected),
      },
    },
    // Order delivery outcomes (linked orders for revenue, Bosta totals for counts)
    deliveryOutcomes: {
      totalShipped: outcomes.total_shipped,
      successfulOrders: Number(bosta.deliveredCount),
      successfulValue: outcomes.successful_value,
      successfulLinked: outcomes.successful_count,
      returnedOrders: Number(bosta.returnedCount) + Number(bosta.cancelledCount),
      returnedValue: outcomes.returned_value,
      returnedLinked: outcomes.returned_count,
      activeOrders: Number(bosta.inTransitCount) + Number(bosta.pendingCount) + Number(bosta.pickedUpCount),
      activeValue: outcomes.active_value,
      notShipped: Number(rev.totalOrders) - outcomes.total_shipped,
      unlinkedShipments: Number(bosta.totalShipments) - outcomes.total_shipped,
      returnRate: Number(bosta.totalShipments) > 0
        ? (Number(bosta.returnedCount) + Number(bosta.cancelledCount)) / Number(bosta.totalShipments)
        : 0,
      lostRevenue: outcomes.returned_value,
    },
    // Nova OS combined insight
    insights: {
      shippingProfit: shippingCharged - bostaTotal,
      wastedOnReturns: bostaRto + bostaExchange + bostaCustomerReturn,
      avgOrderValue: Number(rev.totalOrders) > 0 ? totalPrice / Number(rev.totalOrders) : 0,
      avgShippingPerOrder: Number(rev.totalOrders) > 0 ? bostaTotal / Number(rev.totalOrders) : 0,
      costPerSuccessfulDelivery: Number(bosta.deliveredCount) > 0 ? bostaTotal / Number(bosta.deliveredCount) : 0,
      actualCollectedRevenue: outcomes.successful_value,
      actualProfit: outcomes.successful_value - totalCogs - totalMarketing - totalOperating,
    },
    // P&L Statement
    revenue: {
      grossSales,
      discounts: totalDiscounts,
      refunds: refundAmount,
      netSales,
      shippingCharged,
      totalRevenue,
    },
    cogs: {
      productCost,
      packagingCost,
      shippingCostCogs,
      bostaShipping: bostaTotal,
      bostaDelivery,
      bostaReturns: bostaRto + bostaExchange + bostaCustomerReturn,
      returnCleanup: returnCleanupCost,
      cleaningPerUnit: CLEANING_COST,
      repackagingPerUnit: REPACKAGING_COST,
      total: totalCogs,
    },
    shippingModel: {
      chargedToCustomer: 90,
      avgDeliveryRate: Number(bosta.sendCount) > 0 ? bostaDelivery / Number(bosta.sendCount) : 0,
      avgRtoRate: Number(bosta.rtoCount) > 0 ? bostaRto / Number(bosta.rtoCount) : 0,
      avgExchangeRate: Number(bosta.exchangeCount) > 0 ? bostaExchange / Number(bosta.exchangeCount) : 0,
      avgCrpRate: Number(bosta.customerReturnCount) > 0 ? bostaCustomerReturn / Number(bosta.customerReturnCount) : 0,
      avgAllRate: Number(bosta.totalShipments) > 0 ? bostaTotal / Number(bosta.totalShipments) : 0,
      margin: Number(bosta.sendCount) > 0 ? 90 - (bostaDelivery / Number(bosta.sendCount)) : 0,
      cleaningCost: CLEANING_COST,
      repackagingCost: REPACKAGING_COST,
      totalReturnCostPerOrder: Number(bosta.sendCount) > 0 ? (bostaDelivery / Number(bosta.sendCount)) + (Number(bosta.rtoCount) > 0 ? bostaRto / Number(bosta.rtoCount) : 0) + CLEANING_COST + REPACKAGING_COST : 0,
    },
    grossProfit,
    grossMargin: totalRevenue > 0 ? grossProfit / totalRevenue : 0,
    marketing: {
      adSpend,
      metaPurchases,
      metaCac: metaPurchases > 0 ? adSpend / metaPurchases : 0,
      expenses: marketingExpenses,
      total: totalMarketing,
    },
    operating: {
      salaries,
      salaryPayments,
      subscriptions,
      other: otherExpenses,
      totalExpenses: Number(totalExpenses.total),
      total: totalOperating,
    },
    netProfit,
    netMargin: totalRevenue > 0 ? netProfit / totalRevenue : 0,
    daily,
  });
});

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
