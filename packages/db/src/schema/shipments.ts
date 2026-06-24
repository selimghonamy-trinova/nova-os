import { pgTable, uuid, varchar, numeric, timestamp, integer, pgEnum, uniqueIndex, index } from "drizzle-orm/pg-core";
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

export const shipmentTypeEnum = pgEnum("shipment_type", [
  "send",
  "return_to_origin",
  "customer_return_pickup",
  "exchange",
]);

export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    orderId: uuid("order_id")
      .references(() => orders.id),
    bostaTrackingNumber: varchar("bosta_tracking_number", { length: 255 }).notNull(),
    bostaDeliveryId: varchar("bosta_delivery_id", { length: 255 }),
    status: shipmentStatusEnum("status").notNull().default("pending"),
    shipmentType: shipmentTypeEnum("shipment_type").default("send"),
    bostaStateCode: integer("bosta_state_code"),
    bostaStateValue: varchar("bosta_state_value", { length: 100 }),
    codAmount: numeric("cod_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    codCollected: numeric("cod_collected", { precision: 12, scale: 2 }).notNull().default("0"),
    receiverName: varchar("receiver_name", { length: 255 }),
    receiverPhone: varchar("receiver_phone", { length: 50 }),
    dropoffCity: varchar("dropoff_city", { length: 255 }),
    dropoffAddress: varchar("dropoff_address", { length: 1000 }),
    businessReference: varchar("business_reference", { length: 255 }),
    attemptsCount: integer("attempts_count").default(0),
    shippingCost: numeric("shipping_cost", { precision: 12, scale: 2 }).default("0"),
    awbPdfS3Key: varchar("awb_pdf_s3_key", { length: 512 }),
    bostaCreatedAt: timestamp("bosta_created_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("shipments_org_tracking_idx").on(table.orgId, table.bostaTrackingNumber),
    index("shipments_org_status_idx").on(table.orgId, table.status),
    index("shipments_org_order_idx").on(table.orgId, table.orderId),
  ]
);
