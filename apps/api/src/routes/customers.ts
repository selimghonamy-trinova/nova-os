import { Hono } from "hono";
import { and, eq, sql, ilike, or } from "drizzle-orm";
import { orders } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

/**
 * Customers derived in real-time by aggregating orders per customer email.
 */
app.get("/", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const page = Number(c.req.query("page") ?? "1");
  const limit = Math.min(Number(c.req.query("limit") ?? "25"), 100);
  const search = c.req.query("search");
  const offset = (page - 1) * limit;

  const searchCond = search
    ? or(
        ilike(orders.customerName, `%${search}%`),
        ilike(orders.customerEmail, `%${search}%`),
        ilike(orders.customerPhone, `%${search}%`)
      )
    : undefined;

  const base = and(sql`${orders.customerEmail} is not null`, searchCond);

  const rows = await db
    .select({
      email: orders.customerEmail,
      name: sql<string>`max(${orders.customerName})`,
      phone: sql<string>`max(${orders.customerPhone})`,
      totalOrders: sql<string>`count(*)`,
      totalSpent: sql<string>`coalesce(sum(${orders.totalPrice}), 0)`,
      avgOrderValue: sql<string>`coalesce(avg(${orders.totalPrice}), 0)`,
      firstOrderDate: sql<string>`min(${orders.placedAt})`,
      lastOrderDate: sql<string>`max(${orders.placedAt})`,
    })
    .from(orders)
    .where(base)
    .groupBy(orders.customerEmail)
    .orderBy(sql`sum(${orders.totalPrice}) desc`)
    .limit(limit)
    .offset(offset);

  const [countRow] = await db
    .select({ count: sql<string>`count(distinct ${orders.customerEmail})` })
    .from(orders)
    .where(base);

  const total = Number(countRow.count);

  const data = rows.map((r) => {
    const orderCount = Number(r.totalOrders);
    const spent = Number(r.totalSpent);
    const tags: string[] = [];
    if (orderCount > 3 || spent > 5000) tags.push("VIP");
    if (orderCount > 1) tags.push("Repeat");
    else tags.push("New");
    if (Number(r.avgOrderValue) > 1000) tags.push("High Value");
    return { ...r, totalOrders: orderCount, tags };
  });

  return c.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
});

/** Single customer detail with full order history (lookup by email, base64-safe id = email). */
app.get("/:email", requireRole("orders", "r"), async (c) => {
  const db = c.get("db");
  const email = decodeURIComponent(c.req.param("email"));

  const customerOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.customerEmail, email))
    .orderBy(sql`${orders.placedAt} desc`);

  if (customerOrders.length === 0) {
    return c.json(
      { error: "Not Found", message: "Customer not found", correlationId: crypto.randomUUID() },
      404
    );
  }

  const totalSpent = customerOrders.reduce((s, o) => s + Number(o.totalPrice), 0);
  const first = customerOrders[customerOrders.length - 1];
  const latest = customerOrders[0];

  return c.json({
    email,
    name: latest.customerName,
    phone: latest.customerPhone,
    totalOrders: customerOrders.length,
    totalSpent: String(totalSpent),
    avgOrderValue: String(totalSpent / customerOrders.length),
    firstOrderDate: first.placedAt,
    lastOrderDate: latest.placedAt,
    orders: customerOrders,
  });
});

export default app;
