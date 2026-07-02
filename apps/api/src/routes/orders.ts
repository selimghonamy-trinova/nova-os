import { Hono } from "hono";
import { eq, desc, asc, sql, and, gte, lte, or, ilike, getTableColumns } from "drizzle-orm";
import { orders, orderLineItems, shipments, refundsReturns } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { orderListParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const params = orderListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const conditions = [];
  if (params.status) conditions.push(eq(orders.status, params.status));
  if (params.financialStatus) conditions.push(eq(orders.financialStatus, params.financialStatus));
  if (params.fulfillmentStatus) conditions.push(eq(orders.fulfillmentStatus, params.fulfillmentStatus));
  if (params.from) conditions.push(gte(orders.placedAt, new Date(params.from)));
  if (params.to) conditions.push(lte(orders.placedAt, new Date(params.to)));
  if (params.search) {
    conditions.push(
      or(
        ilike(orders.orderNumber, `%${params.search}%`),
        ilike(orders.customerName, `%${params.search}%`),
        ilike(orders.customerEmail, `%${params.search}%`)
      )
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const sortCol = params.sortBy === "total_price" ? orders.totalPrice
    : params.sortBy === "order_number" ? orders.orderNumber
    : orders.placedAt;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select({
      ...getTableColumns(orders),
      shipmentCount: sql<number>`(select count(*) from shipments where shipments.order_id = ${orders.id})`,
    }).from(orders).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(orders).where(where),
  ]);

  const total = Number(countResult[0].count);

  return c.json({
    data,
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(total / params.limit),
  });
});

/** Orders with problems — fulfilled but no Bosta shipment linked */
app.get("/flagged", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const page = Number(c.req.query("page") || 1);
  const limit = Number(c.req.query("limit") || 25);
  const offset = (page - 1) * limit;

  const flaggedCondition = sql`${orders.id} NOT IN (select order_id from shipments where order_id is not null)`;

  const [data, countResult] = await Promise.all([
    db.select().from(orders).where(flaggedCondition).orderBy(desc(orders.placedAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(orders).where(flaggedCondition),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0].count) / limit),
  });
});

app.get("/:id", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Not Found", message: "Order not found", correlationId: crypto.randomUUID() }, 404);

  const [lineItems, orderShipments, orderRefunds] = await Promise.all([
    db.select().from(orderLineItems).where(eq(orderLineItems.orderId, id)),
    db.select().from(shipments).where(eq(shipments.orderId, id)),
    db.select().from(refundsReturns).where(eq(refundsReturns.orderId, id)),
  ]);

  return c.json({ ...order, lineItems, shipments: orderShipments, refunds: orderRefunds });
});

/** Update order notes, tags, status */
app.patch("/:id", requireRole("orders:edit", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = await c.req.json();

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.tags !== undefined) updates.tags = body.tags;
  if (body.status) updates.status = body.status;
  if (body.financialStatus) updates.financialStatus = body.financialStatus;
  if (body.fulfillmentStatus) updates.fulfillmentStatus = body.fulfillmentStatus;

  const [updated] = await db.update(orders).set(updates).where(eq(orders.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Order not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

export default app;
