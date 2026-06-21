import { Hono } from "hono";
import { eq, desc, asc, sql, ilike } from "drizzle-orm";
import { products, variants, costInputs } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { productListParamsSchema, costInputCreateSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/products", requireRole("inventory", "r"), async (c) => {
  const db = c.get("db");
  const params = productListParamsSchema.parse(c.req.query());
  const offset = (params.page - 1) * params.limit;

  const where = params.search ? ilike(products.title, `%${params.search}%`) : undefined;
  const sortCol = params.sortBy === "created_at" ? products.createdAt : products.title;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [data, countResult] = await Promise.all([
    db.select().from(products).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(products).where(where),
  ]);

  return c.json({
    data,
    total: Number(countResult[0].count),
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(Number(countResult[0].count) / params.limit),
  });
});

app.get("/products/:id", requireRole("inventory", "r"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) return c.json({ error: "Not Found", message: "Product not found", correlationId: crypto.randomUUID() }, 404);

  const productVariants = await db.select().from(variants).where(eq(variants.productId, id));
  const variantIds = productVariants.map((v) => v.id);

  let costs: typeof costInputs.$inferSelect[] = [];
  if (variantIds.length > 0) {
    costs = await db.select().from(costInputs).where(sql`${costInputs.variantId} = ANY(${variantIds})`);
  }

  return c.json({ ...product, variants: productVariants, costInputs: costs });
});

/** Update product status, title, vendor, tags */
app.patch("/products/:id", requireRole("inventory:edit", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = await c.req.json();

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (body.title !== undefined) updates.title = body.title;
  if (body.status !== undefined) updates.status = body.status;
  if (body.vendor !== undefined) updates.vendor = body.vendor;
  if (body.productType !== undefined) updates.productType = body.productType;
  if (body.tags !== undefined) updates.tags = body.tags;

  const [updated] = await db.update(products).set(updates).where(eq(products.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Product not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

/** Update variant price, inventory, SKU */
app.patch("/variants/:id", requireRole("inventory:edit", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = await c.req.json();

  const updates: Record<string, any> = {};
  if (body.price !== undefined) updates.price = String(body.price);
  if (body.compareAtPrice !== undefined) updates.compareAtPrice = body.compareAtPrice ? String(body.compareAtPrice) : null;
  if (body.inventoryQuantity !== undefined) updates.inventoryQuantity = body.inventoryQuantity;
  if (body.sku !== undefined) updates.sku = body.sku;
  if (body.barcode !== undefined) updates.barcode = body.barcode;

  const [updated] = await db.update(variants).set(updates).where(eq(variants.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Variant not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

app.post("/costs", requireRole("inventory:costs", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = costInputCreateSchema.parse(await c.req.json());

  const [cost] = await db
    .insert(costInputs)
    .values({
      variantId: body.variantId,
      unitCost: String(body.unitCost),
      shippingCost: String(body.shippingCost),
      packagingCost: String(body.packagingCost),
      effectiveDate: body.effectiveDate,
      orgId: claims.orgId,
    })
    .returning();

  return c.json(cost, 201);
});

export default app;
