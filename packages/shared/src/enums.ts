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
    "orders:edit": "rw",
    "orders:notes": "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    "inventory:edit": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: "rw",
    "analytics:ads": "rw",
    "analytics:products": "rw",
    finance: "rw",
    "finance:expenses": "rw",
    "finance:salaries": "rw",
    "finance:cod": "rw",
    settings: "rw",
    "settings:users": "rw",
    "settings:sync": "rw",
    "settings:integrations": "rw",
  },
  operations: {
    orders: "rw",
    "orders:edit": "rw",
    "orders:notes": "rw",
    inventory: "rw",
    "inventory:costs": "rw",
    "inventory:edit": "rw",
    shipping: "rw",
    "shipping:actions": "rw",
    analytics: null,
    "analytics:ads": null,
    "analytics:products": null,
    finance: null,
    "finance:expenses": null,
    "finance:salaries": null,
    "finance:cod": null,
    settings: null,
    "settings:users": null,
    "settings:sync": null,
    "settings:integrations": null,
  },
  finance: {
    orders: "r",
    "orders:edit": null,
    "orders:notes": null,
    inventory: null,
    "inventory:costs": "r",
    "inventory:edit": null,
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    "analytics:ads": "r",
    "analytics:products": "r",
    finance: "rw",
    "finance:expenses": "rw",
    "finance:salaries": "rw",
    "finance:cod": "r",
    settings: null,
    "settings:users": null,
    "settings:sync": null,
    "settings:integrations": null,
  },
  viewer: {
    orders: "r",
    "orders:edit": null,
    "orders:notes": null,
    inventory: "r",
    "inventory:costs": null,
    "inventory:edit": null,
    shipping: "r",
    "shipping:actions": null,
    analytics: "r",
    "analytics:ads": "r",
    "analytics:products": "r",
    finance: "r",
    "finance:expenses": "r",
    "finance:salaries": "r",
    "finance:cod": "r",
    settings: null,
    "settings:users": null,
    "settings:sync": null,
    "settings:integrations": null,
  },
};
