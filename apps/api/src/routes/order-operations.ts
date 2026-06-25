import { Hono } from "hono";
import { eq, desc, sql, and, gte, lte } from "drizzle-orm";
import { orders, shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { dateRangeParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const from = c.req.query("from") || new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const to = c.req.query("to") || new Date().toISOString().slice(0, 10);
  const fromDate = new Date(`${from}T00:00:00+03:00`);
  const toDate = new Date(`${to}T23:59:59+03:00`);
  const range = and(gte(orders.placedAt, fromDate), lte(orders.placedAt, toDate));
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000);

  // Daily Shopify orders
  const dailyOrders = await db
    .select({
      day: sql<string>`to_char(${orders.placedAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`,
      placed: sql<string>`count(*)`,
      fulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} = 'fulfilled')`,
      unfulfilled: sql<string>`count(*) filter (where ${orders.fulfillmentStatus} is null or ${orders.fulfillmentStatus} != 'fulfilled')`,
    })
    .from(orders).where(range)
    .groupBy(sql`to_char(${orders.placedAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`)
    .orderBy(desc(sql`to_char(${orders.placedAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`));

  // Daily Bosta shipments
  const dailyShipments = await db
    .select({
      day: sql<string>`to_char(${shipments.bostaCreatedAt}, 'YYYY-MM-DD')`,
      total: sql<string>`count(*)`,
      send: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'send')`,
      delivered: sql<string>`count(*) filter (where ${shipments.status} = 'delivered')`,
      returned: sql<string>`count(*) filter (where ${shipments.status} = 'returned')`,
      inTransit: sql<string>`count(*) filter (where ${shipments.status} = 'in_transit')`,
      rto: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'return_to_origin')`,
      exchange: sql<string>`count(*) filter (where ${shipments.shipmentType} = 'exchange')`,
    })
    .from(shipments)
    .where(and(gte(shipments.bostaCreatedAt, fromDate), lte(shipments.bostaCreatedAt, toDate)))
    .groupBy(sql`to_char(${shipments.bostaCreatedAt}, 'YYYY-MM-DD')`)
    .orderBy(desc(sql`to_char(${shipments.bostaCreatedAt}, 'YYYY-MM-DD')`));

  // ═══ FLAGGED: Only REAL problems ═══

  // 1. Truly no shipment at all (fulfilled but zero Bosta activity)
  const noShipment = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, customerPhone: orders.customerPhone, totalPrice: orders.totalPrice, placedAt: orders.placedAt })
    .from(orders)
    .where(and(range, eq(orders.fulfillmentStatus, "fulfilled"), sql`NOT EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = ${orders.id})`))
    .orderBy(orders.placedAt);

  // 2. Stuck at pickup (state 10, 2+ days) — Bosta never came
  const stuckPickup = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, customerPhone: orders.customerPhone, totalPrice: orders.totalPrice, placedAt: orders.placedAt, bostaStateValue: shipments.bostaStateValue, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(lte(orders.placedAt, twoDaysAgo), eq(shipments.shipmentType, "send"), eq(shipments.bostaStateCode, 10)))
    .orderBy(orders.placedAt);

  // 3. Awaiting Action (state 47) — Bosta needs manual fix
  const awaitingAction = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, customerPhone: orders.customerPhone, totalPrice: orders.totalPrice, placedAt: orders.placedAt, bostaStateValue: shipments.bostaStateValue, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(eq(shipments.shipmentType, "send"), eq(shipments.bostaStateCode, 47)))
    .orderBy(orders.placedAt);

  // 4. Late in transit (state 22-41, 2+ days)
  const lateTransit = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, customerPhone: orders.customerPhone, totalPrice: orders.totalPrice, placedAt: orders.placedAt, bostaStateValue: shipments.bostaStateValue, bostaStateCode: shipments.bostaStateCode, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId, dropoffCity: shipments.dropoffCity, attemptsCount: shipments.attemptsCount })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(lte(orders.placedAt, twoDaysAgo), eq(shipments.shipmentType, "send"), sql`${shipments.bostaStateCode} BETWEEN 22 AND 41`))
    .orderBy(orders.placedAt);

  // ═══ STATUS TABS ═══

  // Awaiting pickup (state 10, recent — today's pending)
  const awaitingPickup = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, customerPhone: orders.customerPhone, totalPrice: orders.totalPrice, placedAt: orders.placedAt, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId, dropoffCity: shipments.dropoffCity })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(eq(shipments.shipmentType, "send"), eq(shipments.bostaStateCode, 10), gte(orders.placedAt, twoDaysAgo)))
    .orderBy(desc(orders.placedAt));

  // In transit (state 22-41)
  const inTransitList = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, totalPrice: orders.totalPrice, placedAt: orders.placedAt, bostaStateValue: shipments.bostaStateValue, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId, dropoffCity: shipments.dropoffCity, attemptsCount: shipments.attemptsCount })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(eq(shipments.shipmentType, "send"), sql`${shipments.bostaStateCode} BETWEEN 22 AND 41`))
    .orderBy(desc(orders.placedAt));

  // Delivered (state 45) in date range
  const deliveredList = await db
    .select({ id: orders.id, shopifyOrderId: orders.shopifyOrderId, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, totalPrice: orders.totalPrice, placedAt: orders.placedAt, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId, dropoffCity: shipments.dropoffCity, deliveredAt: shipments.deliveredAt })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(range, eq(shipments.shipmentType, "send"), eq(shipments.status, "delivered")))
    .orderBy(desc(shipments.deliveredAt));

  // Pending returns (RTO/exchange/CRP in transit)
  const pendingReturns = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber, novaOsNumber: orders.novaOsNumber, customerName: orders.customerName, totalPrice: orders.totalPrice, shipmentType: shipments.shipmentType, status: shipments.status, bostaStateValue: shipments.bostaStateValue, trackingNumber: shipments.bostaTrackingNumber, bostaDeliveryId: shipments.bostaDeliveryId })
    .from(orders).innerJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(sql`${shipments.shipmentType} IN ('return_to_origin','exchange','customer_return_pickup')`, sql`${shipments.status} IN ('in_transit','pending','picked_up')`))
    .orderBy(orders.placedAt);

  // Tab totals
  const deliveredValue = deliveredList.reduce((s, o) => s + Number(o.totalPrice), 0);
  const inTransitValue = inTransitList.reduce((s, o) => s + Number(o.totalPrice), 0);
  const awaitingValue = awaitingPickup.reduce((s, o) => s + Number(o.totalPrice), 0);

  return c.json({
    dailyOrders,
    dailyShipments,
    flagged: { noShipment, stuckPickup, awaitingAction, lateTransit },
    awaitingPickup,
    inTransit: inTransitList,
    delivered: deliveredList,
    pendingReturns,
    summary: {
      deliveredCount: deliveredList.length, deliveredValue,
      inTransitCount: inTransitList.length, inTransitValue,
      awaitingPickupCount: awaitingPickup.length, awaitingPickupValue: awaitingValue,
      pendingReturnCount: pendingReturns.length,
      flaggedCount: noShipment.length + stuckPickup.length + awaitingAction.length + lateTransit.length,
      noShipmentCount: noShipment.length,
      stuckPickupCount: stuckPickup.length,
      awaitingActionCount: awaitingAction.length,
      lateTransitCount: lateTransit.length,
    },
  });
});

export default app;
