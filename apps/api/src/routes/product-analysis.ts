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

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function loadEnv(): Record<string, string> {
  try {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../");
    const envFile = fs.readFileSync(path.join(root, ".env.local"), "utf-8");
    const env: Record<string, string> = {};
    for (const line of envFile.split("\n")) {
      const [key, ...rest] = line.split("=");
      if (key && rest.length) env[key.trim()] = rest.join("=").trim();
    }
    return env;
  } catch { return {}; }
}

const envVars = loadEnv();
const META_TOKEN = envVars.META_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN || "";
const META_ACCOUNT = envVars.META_AD_ACCOUNT_ID || process.env.META_AD_ACCOUNT_ID || "";

async function fetchMetaInsights(from: string, to: string): Promise<Map<string, any>> {
  const map = new Map();
  if (!META_TOKEN || !META_ACCOUNT) return map;
  try {
    const timeRange = encodeURIComponent(JSON.stringify({ since: from, until: to }));
    const url = `https://graph.facebook.com/v21.0/${META_ACCOUNT}/insights?fields=campaign_name,campaign_id,spend,impressions,clicks,cpc,cpm,ctr,actions,cost_per_action_type&time_range=${timeRange}&level=campaign&limit=100&access_token=${META_TOKEN}`;
    const res = await fetch(url);
    if (!res.ok) return map;
    const data = await res.json();
    for (const row of data.data || []) {
      const name = row.campaign_name || "";
      let purchases = 0, cpa = 0;
      for (const a of row.actions || []) {
        if (["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"].includes(a.action_type)) purchases = Number(a.value);
      }
      for (const a of row.cost_per_action_type || []) {
        if (["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"].includes(a.action_type)) cpa = Number(a.value);
      }
      map.set(row.campaign_id, {
        campaignName: name,
        spend: Number(row.spend || 0),
        impressions: Number(row.impressions || 0),
        clicks: Number(row.clicks || 0),
        cpc: Number(row.cpc || 0),
        cpm: Number(row.cpm || 0),
        ctr: Number(row.ctr || 0),
        purchases,
        cpa,
      });
    }
  } catch (e) { /* Meta API error — continue without ads data */ }
  return map;
}

function matchCampaignToProduct(campaignName: string, productTitle: string): boolean {
  const cn = campaignName.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const pt = productTitle.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const baseName = pt.replace(/\s*\([^)]*\)\s*$/, "").trim();

  // Specific exact matches to avoid cross-contamination
  if (baseName === "polka-dot dress") return cn.includes("polka-dot dress") && !cn.includes("modest");
  if (baseName === "modest polka-dot dress") return cn.includes("modest polka");
  if (baseName.includes("elodie")) return cn.includes("elodie");
  if (baseName.includes("sienna")) return cn.includes("sienna");
  if (baseName.includes("la croisee") || baseName.includes("la croisée")) return cn.includes("croisee") || cn.includes("croisée");

  // For "Femme Révolutionnaire" products, match campaigns with "femme" but exclude others
  if (baseName.includes("femme")) return cn.includes("femme");
  if (baseName.includes("stnd. courbe") || baseName.includes("courbe")) return cn.includes("courbe") || cn.includes("base shirt") || cn.includes("base-shirt");
  if (baseName.includes("stnd. plisse") || baseName.includes("plisse")) return cn.includes("plisse");
  if (baseName.includes("nomade")) return cn.includes("nomade");
  if (baseName.includes("la cinthe") || baseName.includes("la cinthé")) return cn.includes("cinthe") || cn.includes("cinthé");

  return false;
}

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

  // In-transit count per product
  const inTransitRows = await db
    .select({
      title: orderLineItems.title,
      inTransitCount: sql<string>`count(distinct ${orders.id})`,
    })
    .from(orderLineItems)
    .innerJoin(orders, eq(orderLineItems.orderId, orders.id))
    .where(and(
      orderRange,
      sql`EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id} AND s.shipment_type = 'send' AND s.status IN ('in_transit','pending','picked_up'))`,
    ))
    .groupBy(orderLineItems.title);

  const inTransitMap = new Map(inTransitRows.map(r => [r.title, Number(r.inTransitCount)]));

  // Fetch Meta Ads data
  const metaMap = await fetchMetaInsights(from, to);
  let totalAdSpend = 0;
  let totalAdPurchases = 0;

  // Build product analysis
  const analysis = [];

  for (const row of salesRows) {
    const title = row.title;
    const unitsSold = Number(row.unitsSold);
    const revenue = Number(row.revenue);
    const totalOrders = Number(row.totalOrders);
    const returnCount = returnMap.get(title) || 0;
    const deliveredCount = deliveredMap.get(title) || 0;
    const inTransitCount = inTransitMap.get(title) || 0;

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
      deliveredValue: deliveredRevenue,
      returnCount,
      returnValue: returnCount * shelfPrice,
      inTransitCount,
      inTransitValue: inTransitCount * shelfPrice,
      returnRate,
      // Profit
      deliveredRevenue,
      deliveredCogs,
      returnTotalCost,
      actualGrossProfit,
      actualMargin: deliveredRevenue > 0 ? (actualGrossProfit / (deliveredRevenue + deliveredShippingIncome)) * 100 : 0,
      // Stock
      totalStock: prodVariants.reduce((s, v) => s + (v.inventoryQuantity || 0), 0),
      // Meta Ads (matched by campaign name)
      metaAds: (() => {
        let spend = 0, impressions = 0, clicks = 0, purchases = 0, cac = 0;
        const matched: string[] = [];
        for (const [cid, m] of metaMap) {
          if (matchCampaignToProduct(m.campaignName, title)) {
            spend += m.spend;
            impressions += m.impressions;
            clicks += m.clicks;
            purchases += m.purchases;
            matched.push(m.campaignName);
          }
        }
        cac = purchases > 0 ? spend / purchases : 0;
        const roas = spend > 0 ? deliveredRevenue / spend : 0;
        totalAdSpend += spend;
        totalAdPurchases += purchases;
        return { spend, impressions, clicks, purchases, cac, roas, campaigns: matched };
      })(),
    });
  }

  const totals = {
    revenue: analysis.reduce((s, p) => s + p.revenue, 0),
    delivered: analysis.reduce((s, p) => s + p.deliveredCount, 0),
    deliveredValue: analysis.reduce((s, p) => s + p.deliveredValue, 0),
    returned: analysis.reduce((s, p) => s + p.returnCount, 0),
    returnedValue: analysis.reduce((s, p) => s + p.returnValue, 0),
    inTransit: analysis.reduce((s, p) => s + p.inTransitCount, 0),
    inTransitValue: analysis.reduce((s, p) => s + p.inTransitValue, 0),
    profit: analysis.reduce((s, p) => s + p.actualGrossProfit, 0),
  };

  return c.json({
    data: analysis,
    totals,
    config: { shippingCharge: SHIPPING_CHARGE, avgDeliveryRate: AVG_DELIVERY_RATE, avgRtoRate: AVG_RTO_RATE, cleaningCost: CLEANING_COST, repackagingCost: REPACKAGING_COST, returnCostPerOrder: AVG_DELIVERY_RATE + AVG_RTO_RATE + CLEANING_COST + REPACKAGING_COST },
    metaSummary: { totalSpend: totalAdSpend, totalPurchases: totalAdPurchases, avgCac: totalAdPurchases > 0 ? totalAdSpend / totalAdPurchases : 0, connected: META_TOKEN.length > 0 },
  });
});

export default app;
