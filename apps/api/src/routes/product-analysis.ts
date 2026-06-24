import { Hono } from "hono";
import { and, gte, lte, desc, sql, eq } from "drizzle-orm";
import { orders, orderLineItems, products, variants, costInputs, shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("analytics", "r"), async (c) => {
  const db = c.get("db");
  const { from, to } = dateRangeParamsSchema.parse(c.req.query());
  const fromDate = new Date(`${from}T00:00:00+02:00`);
  const toDate = new Date(`${to}T23:59:59+02:00`);
  const orderRange = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));

  // Sales per product (from line items joined to orders in range)
  const salesRows = await db
    .select({
      title: orderLineItems.title,
      sku: orderLineItems.sku,
      variantId: orderLineItems.variantId,
      totalOrders: sql<string>`count(distinct ${orderLineItems.orderId})`,
      unitsSold: sql<string>`coalesce(sum(${orderLineItems.quantity}), 0)`,
      revenue: sql<string>`coalesce(sum(${orderLineItems.totalPrice}), 0)`,
      avgUnitPrice: sql<string>`coalesce(avg(${orderLineItems.unitPrice}::numeric), 0)`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(orderRange)
    .groupBy(orderLineItems.title, orderLineItems.sku, orderLineItems.variantId)
    .orderBy(desc(sql`sum(${orderLineItems.totalPrice})`));

  // Get product details (image, variants, costs)
  const allProducts = await db
    .select({
      id: products.id,
      title: products.title,
      imageUrl: products.imageUrl,
      status: products.status,
      vendor: products.vendor,
    })
    .from(products);

  const allVariants = await db
    .select({
      id: variants.id,
      productId: variants.productId,
      title: variants.title,
      sku: variants.sku,
      price: variants.price,
      compareAtPrice: variants.compareAtPrice,
      inventoryQuantity: variants.inventoryQuantity,
    })
    .from(variants);

  const allCosts = await db.select().from(costInputs);

  // Return shipments (to calculate return rate per product)
  const returnRows = await db
    .select({
      title: orderLineItems.title,
      returnCount: sql<string>`count(distinct ${shipments.id})`,
    })
    .from(shipments)
    .innerJoin(orders, eq(shipments.orderId, orders.id))
    .innerJoin(orderLineItems, eq(orderLineItems.orderId, orders.id))
    .where(and(
      eq(shipments.status, "returned"),
      orderRange,
    ))
    .groupBy(orderLineItems.title);

  const returnMap = new Map(returnRows.map(r => [r.title, Number(r.returnCount)]));

  // Group by product title (combine sizes)
  const productMap = new Map<string, any>();

  for (const row of salesRows) {
    const key = row.title.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const existing = productMap.get(row.title) || {
      title: row.title,
      sku: row.sku,
      totalOrders: 0,
      unitsSold: 0,
      revenue: 0,
      avgPrice: 0,
      returns: 0,
    };
    existing.totalOrders += Number(row.totalOrders);
    existing.unitsSold += Number(row.unitsSold);
    existing.revenue += Number(row.revenue);
    existing.avgPrice = Number(row.avgUnitPrice);
    existing.returns = returnMap.get(row.title) || 0;
    productMap.set(row.title, existing);
  }

  // Build product analysis with variants + costs
  const analysis = [];

  for (const [title, sales] of productMap) {
    // Find matching product
    const product = allProducts.find(p => p.title === title);
    const prodVariants = product
      ? allVariants.filter(v => v.productId === product.id)
      : [];

    // Get cost for this product
    const variantIds = prodVariants.map(v => v.id);
    const costs = allCosts.filter(c => variantIds.includes(c.variantId));
    const latestCost = costs.length > 0 ? costs[costs.length - 1] : null;

    const unitCost = latestCost ? Number(latestCost.unitCost) : 0;
    const packagingCost = latestCost ? Number(latestCost.packagingCost) : 0;
    const shippingCostCogs = latestCost ? Number(latestCost.shippingCost) : 0;
    const totalCogs = unitCost + packagingCost + shippingCostCogs;
    const netPerUnit = sales.avgPrice - totalCogs;

    analysis.push({
      title: sales.title,
      imageUrl: product?.imageUrl || null,
      status: product?.status || "unknown",
      vendor: product?.vendor || null,
      // Sizes
      variants: prodVariants.map(v => ({
        title: v.title,
        sku: v.sku,
        price: v.price,
        stock: v.inventoryQuantity,
      })),
      // Costs
      unitCost,
      packagingCost,
      shippingCostCogs,
      totalCogs,
      shelfPrice: sales.avgPrice,
      netPerUnit,
      marginPercent: sales.avgPrice > 0 ? (netPerUnit / sales.avgPrice) * 100 : 0,
      // Sales
      totalOrders: sales.totalOrders,
      unitsSold: sales.unitsSold,
      revenue: sales.revenue,
      totalProfit: netPerUnit * sales.unitsSold,
      // Returns
      returnCount: sales.returns,
      returnRate: sales.unitsSold > 0 ? (sales.returns / sales.unitsSold) * 100 : 0,
      // Stock
      totalStock: prodVariants.reduce((s, v) => s + (v.inventoryQuantity || 0), 0),
    });
  }

  return c.json({ data: analysis });
});

export default app;
