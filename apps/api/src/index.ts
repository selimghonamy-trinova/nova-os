import { Hono } from "hono";
import { handle } from "hono/aws-lambda";
import { authMiddleware, type HonoEnv } from "@nova-os/auth";
import type { Database } from "@nova-os/db";
import { orgContextMiddleware } from "./middleware/org-context.js";
import { errorHandler } from "./middleware/error-handler.js";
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
} from "./routes/index.js";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.onError(errorHandler);

app.use("/api/*", authMiddleware);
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

app.get("/health", (c) => c.json({ status: "ok" }));

export const handler = handle(app);
export default app;
