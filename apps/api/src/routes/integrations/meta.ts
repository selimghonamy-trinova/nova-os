import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { organizations, setOrgContext, type Database } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { buildLoginUrl, exchangeCodeForToken, exchangeForLongLived, listAdAccounts } from "@nova-os/meta-ads";
import { adAccountSchema } from "@nova-os/shared";
import { signState, verifyState } from "../../lib/oauth-state.js";
import { getMetaAppConfig, getOAuthStateKey } from "../../lib/platform-config.js";
import { putOrgSecret, getSecret } from "../../lib/secrets.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const SCOPES = ["ads_read", "read_insights", "business_management"];

const app = new Hono<Env>();

app.get("/connect", requireRole("settings", "rw"), async (c) => {
  const claims = c.get("claims");
  const { appId, redirectUrl } = await getMetaAppConfig();
  const state = signState(claims.orgId, await getOAuthStateKey());
  const authorizeUrl = buildLoginUrl({ appId, scopes: SCOPES, redirectUri: redirectUrl, state });
  return c.json({ authorizeUrl });
});

// Public (isPublicPath).
app.get("/callback", async (c) => {
  const db = c.get("db");
  const q = c.req.query();
  let orgId: string;
  try {
    ({ orgId } = verifyState(q.state, await getOAuthStateKey()));
  } catch {
    return c.redirect(`${process.env.APP_BASE_URL}/onboarding?meta=error&reason=invalid`);
  }
  const { appId, appSecret, redirectUrl } = await getMetaAppConfig();
  const short = await exchangeCodeForToken({ appId, appSecret, redirectUri: redirectUrl, code: q.code });
  const long = await exchangeForLongLived({ appId, appSecret, shortLivedToken: short.accessToken });
  const expiresAt = Date.now() + long.expiresIn * 1000;
  const arn = await putOrgSecret(orgId, "meta", JSON.stringify({ accessToken: long.accessToken, tokenType: "bearer", expiresAt }));

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], orgId);
    await tx.update(organizations).set({ metaSecretArn: arn }).where(eq(organizations.id, orgId));
  });

  return c.redirect(`${process.env.APP_BASE_URL}/onboarding?meta=connected`);
});

app.get("/ad-accounts", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, claims.orgId)).limit(1);
  if (!org?.metaSecretArn) return c.json({ error: "not_connected", message: "Connect Meta first", correlationId: crypto.randomUUID() }, 400);
  const { accessToken } = JSON.parse(await getSecret(org.metaSecretArn)) as { accessToken: string };
  return c.json({ accounts: await listAdAccounts(accessToken) });
});

app.post("/ad-account", requireRole("settings", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { adAccountId } = adAccountSchema.parse(await c.req.json());
  await db.update(organizations).set({ metaAdAccountId: adAccountId }).where(eq(organizations.id, claims.orgId));
  return c.json({ ok: true });
});

export default app;
