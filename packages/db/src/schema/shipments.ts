import { pgTable, uuid, varchar, numeric, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { orders } from "./orders.js";

export const shipmentStatusEnum = pgEnum("shipment_status", [
  "pending",
  "picked_up",
  "in_transit",
  "delivered",
  "returned",
  "cancelled",
]);

export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    bostaTrackingNumber: varchar("bosta_tracking_number", { length: 255 }).notNull(),
    bostaDeliveryId: varchar("bosta_delivery_id", { length: 255 }),
    status: shipmentStatusEnum("status").notNull().default("pending"),
    codAmount: numeric("cod_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    codCollected: numeric("cod_collected", { precision: 12, scale: 2 }).notNull().default("0"),
    awbPdfS3Key: varchar("awb_pdf_s3_key", { length: 512 }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("shipments_org_tracking_idx").on(table.orgId, table.bostaTrackingNumber),
  ]
);
