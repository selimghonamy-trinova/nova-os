import { Hono } from "hono";
import { eq, desc, asc, sql, ilike, and } from "drizzle-orm";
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

  const conditions = [];
  if (params.search) conditions.push(ilike(products.title, `%${params.search}%`));
  if (params.status) conditions.push(eq(products.status, params.status));
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const sortCol = params.sortBy === "created_at" ? products.createdAt : products.title;
  const sortDir = params.sortOrder === "asc" ? asc : desc;

  const [rawProducts, countResult] = await Promise.all([
    db.select().from(products).where(where).orderBy(sortDir(sortCol)).limit(params.limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(products).where(where),
  ]);

  // Fetch variants for all products on this page
  const productIds = rawProducts.map(p => p.id);
  let allVariants: any[] = [];
  if (productIds.length > 0) {
    allVariants = await db.select().from(variants)
      .where(sql`${variants.productId} IN (${sql.join(productIds.map(id => sql`${id}`), sql`, `)})`);
  }

  // Attach variants to products
  const data = rawProducts.map(p => ({
    ...p,
    variants: allVariants.filter(v => v.productId === p.id),
    totalStock: allVariants.filter(v => v.productId === p.id).reduce((s, v) => s + (v.inventoryQuantity || 0), 0),
    variantCount: allVariants.filter(v => v.productId === p.id).length,
  }));

  // Dashboard stats (only on first page, no filter)
  let stats = null;
  if (params.page === 1) {
    const [s] = await db.select({
      totalProducts: sql<string>`count(*)`,
      activeProducts: sql<string>`count(*) filter (where ${products.status} = 'active')`,
      draftProducts: sql<string>`count(*) filter (where ${products.status} = 'draft')`,
    }).from(products);
    const [v] = await db.select({
      totalVariants: sql<string>`count(*)`,
      totalStock: sql<string>`coalesce(sum(${variants.inventoryQuantity}), 0)`,
      outOfStock: sql<string>`count(*) filter (where ${variants.inventoryQuantity} = 0)`,
      lowStock: sql<string>`count(*) filter (where ${variants.inventoryQuantity} > 0 and ${variants.inventoryQuantity} <= 10)`,
    }).from(variants);
    stats = {
      totalProducts: Number(s.totalProducts),
      activeProducts: Number(s.activeProducts),
      draftProducts: Number(s.draftProducts),
      totalVariants: Number(v.totalVariants),
      totalStock: Number(v.totalStock),
      outOfStock: Number(v.outOfStock),
      lowStock: Number(v.lowStock),
    };
  }

  return c.json({
    data,
    stats,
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
    costs = await db
      .select()
      .from(costInputs)
      .where(sql`${costInputs.variantId} IN (${sql.join(variantIds.map(id => sql`${id}`), sql`, `)})`);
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

/** Add a new variant to a product */
app.post("/products/:id/variants", requireRole("inventory:edit", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const productId = c.req.param("id");
  const body = await c.req.json();

  const [variant] = await db
    .insert(variants)
    .values({
      orgId: claims.orgId,
      productId,
      shopifyVariantId: `manual-${Date.now()}`,
      title: body.title || "New Variant",
      sku: body.sku || null,
      price: String(body.price || 0),
      compareAtPrice: body.compareAtPrice ? String(body.compareAtPrice) : null,
      inventoryQuantity: body.inventoryQuantity || 0,
      barcode: body.barcode || null,
    })
    .returning();

  return c.json(variant, 201);
});

/** Delete a variant */
app.delete("/variants/:id", requireRole("inventory:edit", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const [deleted] = await db.delete(variants).where(eq(variants.id, id)).returning();
  if (!deleted) return c.json({ error: "Not Found" }, 404);
  return c.json({ success: true });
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
