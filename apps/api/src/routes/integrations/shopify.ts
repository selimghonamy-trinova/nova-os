import { Hono } from "hono";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { organizations, setOrgContext, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { buildInstallUrl, verifyOAuthHmac, exchangeCode, registerWebhook } from "@nova-os/shopify";
import { signState, verifyState } from "../../lib/oauth-state.js";
import { getShopifyAppConfig, getOAuthStateKey } from "../../lib/platform-config.js";
import { putOrgSecret } from "../../lib/secrets.js";

const SHOP_DOMAIN_UNIQUE_CONSTRAINT = "organizations_shopify_domain_unique";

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
  const authorizeUrl = buildInstallUrl({ shop, clientId, scopes: SCOPES, redirectUri: redirectUrl, state });
  return c.json({ authorizeUrl });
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

  // Reserve the shop domain before doing any Shopify/secret work. Under RLS the app role
  // can only SELECT its own org's row, so an app-level "is this shop taken?" SELECT is
  // always empty for another org's row and can never catch a real conflict (it's dead code
  // in prod). The organizations_shopify_domain_unique index is the only check that fires
  // regardless of RLS visibility, so we let the reservation UPDATE hit it first -- before
  // Shopify's one-time code is exchanged or any secret is written -- so a conflict never
  // orphans a token in Secrets Manager.
  try {
    await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
      await tx.update(organizations).set({ shopifyDomain: shop }).where(eq(organizations.id, orgId));
    });
  } catch (err) {
    // Drizzle wraps driver errors in a DrizzleQueryError; the raw postgres.js PostgresError
    // (with the wire-protocol `code`/`constraint_name` fields) is its `.cause`.
    const cause = err instanceof Error && err.cause instanceof Error ? err.cause : err;
    if (cause instanceof postgres.PostgresError && cause.code === "23505" && cause.constraint_name === SHOP_DOMAIN_UNIQUE_CONSTRAINT) {
      return c.json({ error: "conflict", message: "This store is already connected to another account", correlationId: crypto.randomUUID() }, 409);
    }
    throw err;
  }

  const { accessToken, scope } = await exchangeCode({ shop, clientId, clientSecret, code: q.code });
  const arn = await putOrgSecret(orgId, "shopify", JSON.stringify({ shop, accessToken, scope }));

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.update(organizations).set({ shopifySecretArn: arn }).where(eq(organizations.id, orgId));
  });

  // Webhook (re)registration is best-effort: the connection is established once the token
  // is stored and the shop is linked, so a webhook failure here is a tracked follow-up
  // (reconciliation), not a reason to fail the whole connect flow.
  const address = `${process.env.API_BASE_URL}/api/webhooks/shopify`;
  for (const topic of WEBHOOK_TOPICS) {
    try {
      await registerWebhook({ shop, accessToken, topic, address });
    } catch (e) {
      console.error("shopify webhook registration failed", { shop, topic, error: e });
    }
  }

  return c.redirect(`${process.env.APP_BASE_URL}/onboarding?shopify=connected`);
});

export default app;
