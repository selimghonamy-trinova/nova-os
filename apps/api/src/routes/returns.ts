import { Hono } from "hono";
import { eq, desc, sql, and, ilike, or } from "drizzle-orm";
import { refundsReturns, orders, shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const page = Number(c.req.query("page") || 1);
  const limit = Number(c.req.query("limit") || 50);
  const search = c.req.query("search") || "";
  const offset = (page - 1) * limit;

  const conditions = [];
  if (search) {
    const q = `%${search}%`;
    conditions.push(
      or(
        ilike(orders.customerName, q),
        ilike(orders.orderNumber, q),
      )
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [data, countResult] = await Promise.all([
    db
      .select({
        id: refundsReturns.id,
        orderId: refundsReturns.orderId,
        reason: refundsReturns.reason,
        status: refundsReturns.status,
        amount: refundsReturns.amount,
        refundedAt: refundsReturns.refundedAt,
        orderNumber: orders.orderNumber,
        novaOsNumber: orders.novaOsNumber,
        customerName: orders.customerName,
        totalPrice: orders.totalPrice,
        financialStatus: orders.financialStatus,
      })
      .from(refundsReturns)
      .innerJoin(orders, eq(refundsReturns.orderId, orders.id))
      .where(where)
      .orderBy(desc(refundsReturns.refundedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(refundsReturns)
      .innerJoin(orders, eq(refundsReturns.orderId, orders.id))
      .where(where),
  ]);

  const [stats] = await db
    .select({
      totalCount: sql<number>`count(*)`,
      totalAmount: sql<string>`coalesce(sum(${refundsReturns.amount}), 0)`,
    })
    .from(refundsReturns);

  const [returnShipments] = await db
    .select({
      count: sql<number>`count(*)`,
      shippingCost: sql<string>`coalesce(sum(${shipments.shippingCost}), 0)`,
    })
    .from(shipments)
    .where(sql`${shipments.status} = 'returned' OR ${shipments.shipmentType} != 'send'`);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0].count) / limit),
    stats: {
      totalReturns: Number(stats.totalCount),
      totalRefunded: stats.totalAmount,
      returnShipments: Number(returnShipments.count),
      returnShippingCost: returnShipments.shippingCost,
    },
  });
});

/** Get Bosta return/exchange/cancelled shipments */
app.get("/bosta", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const tab = c.req.query("tab") || "returned";
  const page = Number(c.req.query("page") || 1);
  const limit = Number(c.req.query("limit") || 50);
  const offset = (page - 1) * limit;

  let condition;
  if (tab === "exchanges") {
    condition = eq(shipments.shipmentType, "exchange");
  } else if (tab === "unsuccessful") {
    condition = or(eq(shipments.status, "cancelled"), eq(shipments.status, "returned"));
  } else {
    condition = eq(shipments.status, "returned");
  }

  const [data, countResult] = await Promise.all([
    db.select().from(shipments).where(condition).orderBy(desc(shipments.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(shipments).where(condition),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0].count) / limit),
  });
});

/** Add a manual return/refund */
app.post("/manual", requireRole("orders", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = await c.req.json();

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, String(body.orderNumber)))
    .limit(1);

  if (!order) return c.json({ error: "Order not found", message: `No order with number ${body.orderNumber}` }, 404);

  const [refund] = await db
    .insert(refundsReturns)
    .values({
      orgId: claims.orgId,
      orderId: order.id,
      shopifyRefundId: `manual-${Date.now()}`,
      reason: body.reason || "Manual return",
      amount: String(body.amount || 0),
      status: "refunded",
      refundedAt: new Date(),
    })
    .returning();

  return c.json(refund, 201);
});

export default app;
