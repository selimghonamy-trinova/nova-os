import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type StatusType = "success" | "warning" | "error" | "default" | "info";

// Map status strings to status types
const statusMap: Record<string, StatusType> = {
  // Payment status
  paid: "success",
  pending: "warning",
  refunded: "error",
  partially_refunded: "warning",
  unpaid: "default",

  // Fulfillment status
  fulfilled: "success",
  unfulfilled: "default",
  partially_fulfilled: "warning",

  // Shipment status
  delivered: "success",
  in_transit: "info",
  picked_up: "info",
  out_for_delivery: "info",
  shipped: "info",
  returned: "error",
  failed: "error",
  cancelled: "error",

  // Bosta shipping statuses
  new: "default",
  heading_to_customer: "info",
  rescheduled: "warning",
  unclear_address: "warning",
  return_on_way: "warning",
  awaiting_action: "warning",
  successful: "success",
  delivery_failed: "error",
  rejected_return: "error",
  not_applicable: "default",

  // Order status
  confirmed: "success",
  processing: "info",
  on_hold: "warning",

  // Return statuses
  requested: "warning",
  received: "info",
  inspected: "info",
  approved: "success",
  rejected: "error",
  exchanged: "success",

  // Generic
  active: "success",
  inactive: "default",
  draft: "default",
};

const statusStyles: Record<StatusType, string> = {
  success: "border-transparent bg-green-500/15 text-green-700 dark:text-green-400",
  warning: "border-transparent bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  error: "border-transparent bg-red-500/15 text-red-700 dark:text-red-400",
  info: "border-transparent bg-blue-500/15 text-blue-700 dark:text-blue-400",
  default: "border-transparent bg-muted text-muted-foreground",
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const type = statusMap[status.toLowerCase().replace(/\s+/g, "_")] || "default";
  const label = status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Badge
      variant="outline"
      className={cn(statusStyles[type], className)}
    >
      {label}
    </Badge>
  );
}
