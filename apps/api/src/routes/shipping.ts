import { Hono } from "hono";
import { eq, desc, asc, sql, and } from "drizzle-orm";
import { shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { shipmentListParamsSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("shipping", "r"), async (c) => {
  const db = c.get("db");
  const params = shipmentListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const conditions = [];
  if (params.status) conditions.push(eq(shipments.status, params.status));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const sortCol = params.sortBy === "status" ? shipments.status
    : params.sortBy === "cod_amount" ? shipments.codAmount
    : shipments.createdAt;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select().from(shipments).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(shipments).where(where),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(Number(countResult[0].count) / params.limit),
  });
});

export default app;
