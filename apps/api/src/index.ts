import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { handle } from "hono/aws-lambda";
import { authMiddleware, createCognitoVerifier, type HonoEnv } from "@nova-os/auth";
import { devAuthMiddleware } from "./middleware/dev-auth.js";
import type { Database } from "@nova-os/db";
import { orgContextMiddleware } from "./middleware/org-context.js";
import { errorHandler } from "./middleware/error-handler.js";
import { isPublicPath } from "./middleware/public-paths.js";
import { isProd } from "./lib/runtime.js";
import { corsOrigins } from "./lib/cors-config.js";
import {
  ordersRoutes,
  inventoryRoutes,
  shippingRoutes,
  bostaActionsRoutes,
  analyticsRoutes,
  financeRoutes,
  settingsRoutes,
  expensesRoutes,
  salariesRoutes,
  campaignMappingsRoutes,
  syncLogsRoutes,
  customersRoutes,
  returnsRoutes,
  productAnalysisRoutes,
  orderOperationsRoutes,
  meRoutes,
  signupRoutes,
  shopifyIntegrationRoutes,
  metaIntegrationRoutes,
  bostaIntegrationRoutes,
  onboardingRoutes,
} from "./routes/index.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const isDev = !isProd();

const app = new Hono<Env>();

app.onError(errorHandler);

// CORS applies in every environment; origins come from env (Vercel domain in prod).
app.use(
  "/api/*",
  cors({ origin: corsOrigins(), credentials: true })
);

// Both middlewares are typed for the narrower `HonoEnv` (no `db` variable) and
// only ever read/write auth-related context — they never touch `c.get/set("db")`
// — so widening them to this file's `Env` (HonoEnv + db) is safe.
const authGuard = (isDev
  ? devAuthMiddleware
  : authMiddleware(
      createCognitoVerifier({
        region: process.env.COGNITO_REGION!,
        userPoolId: process.env.COGNITO_USER_POOL_ID!,
        clientId: process.env.COGNITO_CLIENT_ID!,
      })
    )) as unknown as MiddlewareHandler<Env>;

app.use("/api/*", async (c, next) =>
  isPublicPath(c.req.path) ? next() : authGuard(c, next)
);
app.use("/api/*", orgContextMiddleware);

app.route("/api/orders", ordersRoutes);
app.route("/api/inventory", inventoryRoutes);
app.route("/api/shipping", shippingRoutes);
app.route("/api/bosta", bostaActionsRoutes);
app.route("/api/analytics", analyticsRoutes);
app.route("/api/finance", financeRoutes);
app.route("/api/settings", settingsRoutes);
app.route("/api/expenses", expensesRoutes);
app.route("/api/salaries", salariesRoutes);
app.route("/api/campaign-mappings", campaignMappingsRoutes);
app.route("/api/sync-logs", syncLogsRoutes);
app.route("/api/customers", customersRoutes);
app.route("/api/returns", returnsRoutes);
app.route("/api/product-analysis", productAnalysisRoutes);
app.route("/api/order-operations", orderOperationsRoutes);
app.route("/api/me", meRoutes);
app.route("/api/signup", signupRoutes);
app.route("/api/integrations/shopify", shopifyIntegrationRoutes);
app.route("/api/integrations/meta", metaIntegrationRoutes);
app.route("/api/integrations/bosta", bostaIntegrationRoutes);
app.route("/api/onboarding", onboardingRoutes);

app.get("/health", (c) => c.json({ status: "ok" }));

export const handler = handle(app);
export default app;
