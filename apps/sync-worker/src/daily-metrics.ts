import { sql, and, gte, lte, eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  orders,
  shipments,
  adInsights,
  dailyMetrics,
  organizations,
} from "@nova-os/db";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";

export async function computeDailyMetrics(db: Database, org: typeof organizations.$inferSelect, date: string) {
  await db.transaction(async (tx) => {
    const txDb = tx as unknown as Database;
    await setOrgContext(tx as unknown as PostgresJsDatabase, org.id);

    const dayStart = `${date}T00:00:00Z`;
    const dayEnd = `${date}T23:59:59Z`;

    const orderStats = await txDb
      .select({
        totalOrders: sql<string>`count(*)`,
        totalRevenue: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
        totalShipping: sql<string>`coalesce(sum(${orders.totalShipping}), 0)`,
      })
      .from(orders)
      .where(and(gte(orders.placedAt, new Date(dayStart)), lte(orders.placedAt, new Date(dayEnd))));

    const adStats = await txDb
      .select({
        totalAdSpend: sql<string>`coalesce(sum(${adInsights.spend}), 0)`,
      })
      .from(adInsights)
      .where(eq(adInsights.date, date));

    const shipmentStats = await txDb
      .select({
        total: sql<string>`count(*)`,
        delivered: sql<string>`count(*) filter (where ${shipments.status} = 'delivered')`,
        codExpected: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
        codCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
      })
      .from(shipments)
      .where(and(gte(shipments.createdAt, new Date(dayStart)), lte(shipments.createdAt, new Date(dayEnd))));

    const totalOrders = Number(orderStats[0].totalOrders);
    const totalRevenue = Number(orderStats[0].totalRevenue);
    const totalShippingCost = Number(orderStats[0].totalShipping);
    const totalAdSpend = Number(adStats[0].totalAdSpend);
    const totalShipments = Number(shipmentStats[0].total);
    const deliveredCount = Number(shipmentStats[0].delivered);
    const codExpected = Number(shipmentStats[0].codExpected);
    const codCollected = Number(shipmentStats[0].codCollected);

    const totalCogs = 0; // Requires joining cost_inputs per line item — simplified for now
    const grossProfit = totalRevenue - totalCogs - totalShippingCost;
    const netProfit = grossProfit - totalAdSpend;

    await txDb
      .insert(dailyMetrics)
      .values({
        orgId: org.id,
        date,
        totalOrders: String(totalOrders),
        totalRevenue: String(totalRevenue),
        totalCogs: String(totalCogs),
        totalShippingCost: String(totalShippingCost),
        totalAdSpend: String(totalAdSpend),
        grossProfit: String(grossProfit),
        netProfit: String(netProfit),
        avgOrderValue: totalOrders > 0 ? String(totalRevenue / totalOrders) : "0",
        returnRate: "0",
        deliverySuccessRate: totalShipments > 0 ? String(deliveredCount / totalShipments) : "0",
        codCollectionRate: codExpected > 0 ? String(codCollected / codExpected) : "0",
      })
      .onConflictDoUpdate({
        target: [dailyMetrics.orgId, dailyMetrics.date],
        set: {
          totalOrders: String(totalOrders),
          totalRevenue: String(totalRevenue),
          totalShippingCost: String(totalShippingCost),
          totalAdSpend: String(totalAdSpend),
          grossProfit: String(grossProfit),
          netProfit: String(netProfit),
          avgOrderValue: totalOrders > 0 ? String(totalRevenue / totalOrders) : "0",
          deliverySuccessRate: totalShipments > 0 ? String(deliveredCount / totalShipments) : "0",
          codCollectionRate: codExpected > 0 ? String(codCollected / codExpected) : "0",
        },
      });
  });
}
