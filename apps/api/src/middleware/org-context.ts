import type { MiddlewareHandler } from "hono";
import { createDb, setOrgContext, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";
import { isPublicPath } from "./public-paths.js";
import { isProd } from "../lib/runtime.js";

type DbEnv = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

let dbInstance: Database | null = null;

function getDb(): Database {
  if (!dbInstance) {
    dbInstance = createDb(process.env.DATABASE_URL!);
  }
  return dbInstance;
}

const isDev = !isProd();

export const orgContextMiddleware: MiddlewareHandler<DbEnv> = async (c, next) => {
  const db = getDb();

  if (isPublicPath(c.req.path)) {
    c.set("db", db); // base handle, no tenant context — handler manages its own tx
    return next();
  }

  const claims = c.get("claims");

  if (isDev) {
    c.set("db", db);
    await next();
  } else {
    await db.transaction(async (tx) => {
      await setOrgContext(tx as unknown as Parameters<typeof setOrgContext>[0], claims.orgId);
      c.set("db", tx as unknown as Database);
      await next();
    });
  }
};
