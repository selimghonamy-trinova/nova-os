import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export async function setOrgContext(
  db: PostgresJsDatabase,
  orgId: string
): Promise<void> {
  // `SET LOCAL <name> = $1` is rejected by Postgres (no bind params in SET).
  // set_config(name, value, is_local=true) is the bind-safe, transaction-scoped equivalent.
  await db.execute(sql`select set_config('app.current_org', ${orgId}, true)`);
}
