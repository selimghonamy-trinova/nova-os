import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export async function setOrgContext(
  db: PostgresJsDatabase,
  orgId: string
): Promise<void> {
  await db.execute(sql`SET LOCAL app.current_org = ${orgId}`);
}
