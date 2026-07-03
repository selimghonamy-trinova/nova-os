import { Hono } from "hono";
import { and, eq, ne } from "drizzle-orm";
import { organizations, setOrgContext, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "@nova-os/shopify";
import { signState, verifyState } from "../../lib/oauth-state.js";
import { getShopifyAppConfig, getOAuthStateKey } from "../../lib/platform-config.js";
import { putOrgSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const SCOPES = ["read_orders", "read_products", "read_customers", "read_inventory", "read_fulfillments", "read_shipping", "read_analytics"];
const WEBHOOK_TOPICS = ["orders/create", "orders/updated", "orders/paid", "orders/fulfilled", "refunds/create"];
const SHOP_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;

const app = new Hono<Env>();

// Authenticated: start the OAuth round-trip.
app.get("/install", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const shop = c.req.query("shop") ?? "";
  if (!SHOP_RE.test(shop)) {
    return c.json({ error: "invalid_shop", message: "Expected a *.myshopify.com domain", correlationId: crypto.randomUUID() }, 400);
  }
  const { clientId, redirectUrl } = await getShopifyAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  return c.redirect(buildInstallUrl({ shop, clientId, scopes: SCOPES, redirectUri: redirectUrl, state }));
});

// Public (isPublicPath): provider callback. Auth is the signed state + Shopify HMAC.
app.get("/callback", async (c) => {
  const db = c.get("db");
  const q = c.req.query();
  const { clientId, clientSecret } = await getShopifyAppConfig();

  if (!verifyOAuthHmac(q, clientSecret)) {
    return c.json({ error: "invalid_hmac", correlationId: crypto.randomUUID() }, 401);
  }
  let orgId: string;
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.json({ error: "invalid_state", correlationId: crypto.randomUUID() }, 401);
  }
  const shop = q.shop;
  if (!SHOP_RE.test(shop)) return c.json({ error: "invalid_shop", correlationId: crypto.randomUUID() }, 400);

  // Reject a shop already linked to a different org (app-level 409; DB unique index is the backstop).
  const conflict = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(and(eq(organizations.shopifyDomain, shop), ne(organizations.id, orgId)))
    .limit(1);
  if (conflict.length > 0) {
    return c.json({ error: "conflict", message: "This store is already connected to another account", correlationId: crypto.randomUUID() }, 409);
  }

  const { accessToken, scope } = await exchangeCode({ shop, clientId, clientSecret, code: q.code });
  const arn = await putOrgSecret(orgId, "shopify", JSON.stringify({ shop, accessToken, scope }));

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.update(organizations).set({ shopifyDomain: shop, shopifySecretArn: arn }).where(eq(organizations.id, orgId));
  });

  const address = `${process.env.APP_BASE_URL}/api/webhooks/shopify`;
  for (const topic of WEBHOOK_TOPICS) {
    await registerWebhook({ shop, accessToken, topic, address });
  }

  return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=connected`);
});

export default app;
