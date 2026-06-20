import type { MiddlewareHandler } from "hono";
import { sql } from "drizzle-orm";
import { createDb, type Database } from "@nova-os/db";
import type { HonoEnv } from "@nova-os/auth";

type DbEnv = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

let dbInstance: Database | null = null;

function getDb(): Database {
  if (!dbInstance) {
    dbInstance = createDb(process.env.DATABASE_URL!);
  }
  return dbInstance;
}

const isDev = !process.env.AWS_LAMBDA_FUNCTION_NAME;

export const orgContextMiddleware: MiddlewareHandler<DbEnv> = async (c, next) => {
  const db = getDb();
  const claims = c.get("claims");

  if (isDev) {
    c.set("db", db);
    await next();
  } else {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL app.current_org = ${claims.orgId}`);
      c.set("db", tx as unknown as Database);
      await next();
    });
  }
};
