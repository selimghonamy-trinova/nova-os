import { Hono } from "hono";
import { and, gte, lte, desc, sql, eq } from "drizzle-orm";
import { orders, orderLineItems, products, variants, costInputs, shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const SHIPPING_CHARGE = 90;
const CLEANING_COST = 12;
const REPACKAGING_COST = 5;
const AVG_DELIVERY_RATE = 64.66;
const AVG_RTO_RATE = 36.50;

const app = new Hono<Env>();

app.get("/", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00+03:00`);
  const toDate = new Date(`${to}T23:59:59+03:00`);
  const orderRange = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));

  // Sales per product title
  const salesRows = await db
    .select({
      title: orderLineItems.title,
      totalOrders: sql<string>`count(distinct ${orderLineItems.orderId})`,
      unitsSold: sql<string>`coalesce(sum(${orderLineItems.quantity}), 0)`,
      revenue: sql<string>`coalesce(sum(${orderLineItems.totalPrice}), 0)`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(orderRange)
    .groupBy(orderLineItems.title)
    .orderBy(desc(sql`sum(${orderLineItems.totalPrice})`));

  // Product catalog
  const allProducts = await db.select().from(products);
  const allVariants = await db.select().from(variants);
  const allCosts = await db.select().from(costInputs);

  // Return count per product (orders that have RTO shipments)
  const returnRows = await db
    .select({
      title: orderLineItems.title,
      returnCount: sql<string>`count(distinct ${orders.id})`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(and(
      orderRange,
      sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'return_to_origin')`,
    ))
    .groupBy(orderLineItems.title);

  const returnMap = new Map(returnRows.map(r => [r.title, Number(r.returnCount)]));

  // Delivered count per product
  const deliveredRows = await db
    .select({
      title: orderLineItems.title,
      deliveredCount: sql<string>`count(distinct ${orders.id})`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(and(
      orderRange,
      sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'send' AND s.status = 'delivered')`,
    ))
    .groupBy(orderLineItems.title);

  const deliveredMap = new Map(deliveredRows.map(r => [r.title, Number(r.deliveredCount)]));

  // Build product analysis
  const analysis = [];

  for (const row of salesRows) {
    const title = row.title;
    const unitsSold = Number(row.unitsSold);
    const revenue = Number(row.revenue);
    const totalOrders = Number(row.totalOrders);
    const returnCount = returnMap.get(title) || 0;
    const deliveredCount = deliveredMap.get(title) || 0;

    // Find matching product
    const product = allProducts.find(p => p.title === title);
    const prodVariants = product ? allVariants.filter(v => v.productId === product.id) : [];

    // Current shelf price from Shopify (use max variant price, not avg sold)
    const shelfPrice = prodVariants.length > 0
      ? Math.max(...prodVariants.map(v => Number(v.price)))
      : revenue / Math.max(unitsSold, 1);

    // Costs
    const variantIds = prodVariants.map(v => v.id);
    const costs = allCosts.filter(c => variantIds.includes(c.variantId));
    const latestCost = costs.length > 0 ? costs[costs.length - 1] : null;

    const unitCost = latestCost ? Number(latestCost.unitCost) : 0;
    const packagingCost = latestCost ? Number(latestCost.packagingCost) : 0;

    // Shipping economics (using actual weighted averages from Bosta data)
    const shippingMargin = SHIPPING_CHARGE - AVG_DELIVERY_RATE;

    // Return costs: original send cost + RTO cost + cleaning + repackaging
    const totalReturnCostPerUnit = AVG_DELIVERY_RATE + AVG_RTO_RATE + CLEANING_COST + REPACKAGING_COST;

    // Return rate
    const returnRate = totalOrders > 0 ? (returnCount / totalOrders) * 100 : 0;

    // Net per unit (before returns)
    const totalCogsPer = unitCost + packagingCost;
    const netPerUnit = shelfPrice - totalCogsPer;

    // Actual profit accounting for returns
    // COGS only on delivered units (returned products come back to warehouse)
    const deliveredRevenue = deliveredCount * shelfPrice;
    const deliveredShippingIncome = deliveredCount * SHIPPING_CHARGE;
    const deliveredCogs = deliveredCount * totalCogsPer;
    const deliveredShippingCost = deliveredCount * AVG_DELIVERY_RATE;
    // Return cost = we paid to send it + paid RTO + cleaning + repackaging (but product comes back)
    const returnTotalCost = returnCount * totalReturnCostPerUnit;

    const actualGrossProfit = deliveredRevenue + deliveredShippingIncome - deliveredCogs - deliveredShippingCost - returnTotalCost;

    analysis.push({
      title,
      imageUrl: product?.imageUrl || null,
      status: product?.status || "unknown",
      vendor: product?.vendor || null,
      variants: prodVariants.map(v => ({
        title: v.title,
        sku: v.sku,
        price: v.price,
        stock: v.inventoryQuantity,
      })),
      // Pricing
      shelfPrice,
      unitCost,
      packagingCost,
      totalCogsPer,
      netPerUnit,
      marginPercent: shelfPrice > 0 ? (netPerUnit / shelfPrice) * 100 : 0,
      // Shipping
      shippingCharge: SHIPPING_CHARGE,
      avgDeliveryRate: AVG_DELIVERY_RATE,
      avgRtoRate: AVG_RTO_RATE,
      shippingMarginPerOrder: shippingMargin,
      // Return costs (send + RTO + cleaning + repackaging)
      returnCosts: {
        originalSendCost: AVG_DELIVERY_RATE,
        rtoShippingCost: AVG_RTO_RATE,
        cleaning: CLEANING_COST,
        repackaging: REPACKAGING_COST,
        totalPerReturn: totalReturnCostPerUnit,
      },
      // Sales
      totalOrders,
      unitsSold,
      revenue,
      deliveredCount,
      returnCount,
      returnRate,
      // Profit
      deliveredRevenue,
      deliveredCogs,
      returnTotalCost,
      actualGrossProfit,
      actualMargin: deliveredRevenue > 0 ? (actualGrossProfit / (deliveredRevenue + deliveredShippingIncome)) * 100 : 0,
      // Stock
      totalStock: prodVariants.reduce((s, v) => s + (v.inventoryQuantity || 0), 0),
      // Meta Ads placeholder
      metaAds: { spend: 0, impressions: 0, clicks: 0, cac: 0, roas: 0 },
    });
  }

  return c.json({ data: analysis, config: { shippingCharge: SHIPPING_CHARGE, avgDeliveryRate: AVG_DELIVERY_RATE, avgRtoRate: AVG_RTO_RATE, cleaningCost: CLEANING_COST, repackagingCost: REPACKAGING_COST, returnCostPerOrder: AVG_DELIVERY_RATE + AVG_RTO_RATE + CLEANING_COST + REPACKAGING_COST } });
});

export default app;
