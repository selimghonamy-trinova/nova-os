import { Hono } from "hono";
import { eq, desc, asc, sql, and, or, ilike } from "drizzle-orm";
import { shipments } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { shipmentListParamsSchema, BOSTA_RATES, getZoneLabel } from "@nova-os/shared";
import type { Database } from "@nova-os/db";
import type { BostaZone } from "@nova-os/shared";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("shipping", "r"), async (c) => {
  const db = c.get("db");
  const params = shipmentListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const conditions = [];
  if (params.status) conditions.push(eq(shipments.status, params.status));
  if (params.search) {
    const q = `%${params.search}%`;
    conditions.push(
      or(
        ilike(shipments.bostaTrackingNumber, q),
        ilike(shipments.receiverName, q),
        ilike(shipments.receiverPhone, q),
        ilike(shipments.businessReference, q),
        ilike(shipments.dropoffCity, q),
      )
    );
  }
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

/** Summary stats for the shipping dashboard KPIs. */
app.get("/stats", requireRole("shipping", "r"), async (c) => {
  const db = c.get("db");

  const rows = await db
    .select({
      status: shipments.status,
      count: sql<string>`count(*)`,
      codTotal: sql<string>`coalesce(sum(${shipments.codAmount}), 0)`,
      codCollected: sql<string>`coalesce(sum(${shipments.codCollected}), 0)`,
    })
    .from(shipments)
    .groupBy(shipments.status);

  const typeRows = await db
    .select({
      shipmentType: shipments.shipmentType,
      count: sql<string>`count(*)`,
    })
    .from(shipments)
    .groupBy(shipments.shipmentType);

  const cityRows = await db
    .select({
      city: shipments.dropoffCity,
      count: sql<string>`count(*)`,
    })
    .from(shipments)
    .where(sql`${shipments.dropoffCity} is not null`)
    .groupBy(shipments.dropoffCity)
    .orderBy(desc(sql`count(*)`))
    .limit(20);

  return c.json({
    byStatus: rows,
    byType: typeRows,
    topCities: cityRows,
  });
});

/** Bosta shipping rates card */
app.get("/rates", requireRole("shipping", "r"), async (c) => {
  const zones = (Object.keys(BOSTA_RATES) as BostaZone[]).map((zone) => ({
    zone,
    label: getZoneLabel(zone),
    rates: BOSTA_RATES[zone],
  }));
  return c.json({ zones });
});

/** Update shipment notes/status (for manual overrides) */
app.patch("/:id", requireRole("shipping", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = await c.req.json();

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (body.status) updates.status = body.status;
  if (body.codCollected !== undefined) updates.codCollected = String(body.codCollected);

  const [updated] = await db.update(shipments).set(updates).where(eq(shipments.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Shipment not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

export default app;
