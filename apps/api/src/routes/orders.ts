import { Hono } from "hono";
import { eq, desc, asc, sql, and, gte, lte, or, ilike } from "drizzle-orm";
import { orders, orderLineItems } from "@nova-os/db";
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
    db.select().from(orders).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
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

app.get("/:id", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Not Found", message: "Order not found", correlationId: crypto.randomUUID() }, 404);

  const lineItems = await db.select().from(orderLineItems).where(eq(orderLineItems.orderId, id));

  return c.json({ ...order, lineItems });
});

export default app;
