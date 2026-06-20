import { BostaClient } from "@nova-os/bosta";
import { shipments, syncLog, organizations } from "@nova-os/db";
import { eq, notInArray } from "drizzle-orm";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

const TERMINAL_STATUSES = ["delivered", "returned", "cancelled"] as const;

export async function syncBosta(db: Database, org: typeof organizations.$inferSelect, apiKey: string) {
  const client = new BostaClient(apiKey);
  let recordsProcessed = 0;

  await db.transaction(async (tx) => {
    await setOrgContext(tx as unknown as PostgresJsDatabase, org.id);

    const activeShipments = await (tx as unknown as Database)
      .select()
      .from(shipments)
      .where(notInArray(shipments.status, [...TERMINAL_STATUSES]));

    for (const shipment of activeShipments) {
      try {
        const delivery = await client.getDelivery(shipment.bostaTrackingNumber);
        const statusMap: Record<string, string> = {
          "10": "pending",
          "20": "picked_up",
          "30": "in_transit",
          "45": "delivered",
          "46": "returned",
          "49": "cancelled",
        };
        const newStatus = statusMap[String(delivery.state.code)] ?? shipment.status;

        await (tx as unknown as Database)
          .update(shipments)
          .set({
            status: newStatus as typeof shipment.status,
            codCollected: String(delivery.collectedAmount),
            deliveredAt: newStatus === "delivered" ? new Date() : shipment.deliveredAt,
            updatedAt: new Date(),
          })
          .where(eq(shipments.id, shipment.id));

        recordsProcessed++;
      } catch (err) {
        console.error(`Failed to sync shipment ${shipment.bostaTrackingNumber}:`, err);
      }
    }

    await (tx as unknown as Database).insert(syncLog).values({
      orgId: org.id,
      source: "bosta",
      syncType: "poll",
      status: "completed",
      recordsProcessed,
      completedAt: new Date(),
    });
  });

  return recordsProcessed;
}
