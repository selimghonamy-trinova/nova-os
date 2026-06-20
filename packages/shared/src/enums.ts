export const USER_ROLES = ["owner", "operations", "finance", "viewer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SHIPMENT_STATUSES = [
  "pending",
  "picked_up",
  "in_transit",
  "delivered",
  "returned",
  "cancelled",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SYNC_SOURCES = ["shopify", "bosta", "meta"] as const;
export type SyncSource = (typeof SYNC_SOURCES)[number];

export const SYNC_TYPES = ["webhook", "poll", "backfill"] as const;
export type SyncType = (typeof SYNC_TYPES)[number];

export const ROLE_LANDING_PAGE: Record<UserRole, string> = {
  owner: "/analytics",
  operations: "/orders",
  finance: "/finance",
  viewer: "/analytics",
};

export const ROLE_PERMISSIONS: Record<UserRole, Record<string, "rw" | "r" | null>> = {
  owner: {
    orders: "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: "rw",
    finance: "rw",
    settings: "rw",
    "settings:users": "rw",
  },
  operations: {
    orders: "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: null,
    finance: null,
    settings: null,
    "settings:users": null,
  },
  finance: {
    orders: "r",
    inventory: null,
    "inventory:costs": "r",
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    finance: "rw",
    settings: null,
    "settings:users": null,
  },
  viewer: {
    orders: "r",
    inventory: "r",
    "inventory:costs": null,
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    finance: "r",
    settings: null,
    "settings:users": null,
  },
};
