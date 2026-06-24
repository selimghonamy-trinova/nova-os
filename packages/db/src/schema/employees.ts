import { pgTable, uuid, varchar, numeric, integer, boolean, text, timestamp } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const employees = pgTable("employees", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  name: varchar("name", { length: 255 }).notNull(),
  title: varchar("title", { length: 255 }),
  baseSalary: numeric("base_salary", { precision: 12, scale: 2 }).notNull(),
  payDay: integer("pay_day").notNull().default(1),
  allowances: numeric("allowances", { precision: 12, scale: 2 }).notNull().default("0"),
  commissionType: varchar("commission_type", { length: 20 }),
  commissionValue: numeric("commission_value", { precision: 12, scale: 4 }),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  lastPaidAt: timestamp("last_paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
