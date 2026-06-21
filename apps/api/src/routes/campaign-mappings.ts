import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { campaignProductMappings, adCampaigns, products } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("analytics:ads", "r"), async (c) => {
  const db = c.get("db");

  const data = await db
    .select({
      id: campaignProductMappings.id,
      orgId: campaignProductMappings.orgId,
      campaignId: campaignProductMappings.campaignId,
      productId: campaignProductMappings.productId,
      campaignName: adCampaigns.name,
      productTitle: products.title,
      createdAt: campaignProductMappings.createdAt,
    })
    .from(campaignProductMappings)
    .innerJoin(adCampaigns, eq(campaignProductMappings.campaignId, adCampaigns.id))
    .innerJoin(products, eq(campaignProductMappings.productId, products.id));

  return c.json({ data });
});

app.post("/", requireRole("analytics:ads", "rw"), async (c) => {
  const db = c.get("db");
  const body = await c.req.json<{ campaignId: string; productId: string }>();
  const orgId = c.get("claims").orgId;

  const [mapping] = await db
    .insert(campaignProductMappings)
    .values({
      orgId,
      campaignId: body.campaignId,
      productId: body.productId,
    })
    .returning();

  return c.json(mapping, 201);
});

app.delete("/:id", requireRole("analytics:ads", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [deleted] = await db
    .delete(campaignProductMappings)
    .where(eq(campaignProductMappings.id, id))
    .returning();

  if (!deleted) {
    return c.json(
      { error: "Not Found", message: "Mapping not found", correlationId: crypto.randomUUID() },
      404
    );
  }

  return c.json({ success: true });
});

export default app;
