import { pgTable, uuid, varchar, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const syncSourceEnum = pgEnum("sync_source", ["shopify", "bosta", "meta"]);
export const syncTypeEnum = pgEnum("sync_type", ["webhook", "poll", "backfill"]);

export const syncLog = pgTable("sync_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  source: syncSourceEnum("source").notNull(),
  syncType: syncTypeEnum("sync_type").notNull(),
  status: varchar("status", { length: 50 }).notNull(),
  recordsProcessed: integer("records_processed").notNull().default(0),
  errorMessage: varchar("error_message", { length: 2048 }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});
