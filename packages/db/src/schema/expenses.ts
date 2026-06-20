import { pgTable, uuid, varchar, numeric, date, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const expenseCategoryEnum = pgEnum("expense_category", [
  "photo_shoot", "content_creation", "pr_influencer",
  "subscription", "packaging_bulk", "salary", "other"
]);

export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  category: expenseCategoryEnum("category").notNull(),
  description: varchar("description", { length: 512 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  date: date("date").notNull(),
  isRecurring: boolean("is_recurring").notNull().default(false),
  recurringInterval: varchar("recurring_interval", { length: 20 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
