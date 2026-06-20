import {
  type LucideIcon,
  Inbox,
  ShoppingCart,
  Package,
  Truck,
  BarChart3,
  DollarSign,
  Users,
  RotateCcw,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// Context-specific defaults for each section
const contextDefaults: Record<
  string,
  { icon: LucideIcon; title: string; description: string; actionLabel?: string }
> = {
  orders: {
    icon: ShoppingCart,
    title: "No orders yet",
    description: "Connect Shopify to automatically sync your orders here.",
    actionLabel: "Connect Shopify",
  },
  inventory: {
    icon: Package,
    title: "No products found",
    description: "Your inventory will appear here once products are synced from Shopify.",
    actionLabel: "Sync Inventory",
  },
  shipping: {
    icon: Truck,
    title: "No shipments",
    description: "Shipments will show up here when orders are fulfilled and sent via Bosta.",
    actionLabel: "Create Shipment",
  },
  analytics: {
    icon: BarChart3,
    title: "No analytics data",
    description: "Start selling to see revenue, orders, and performance metrics here.",
  },
  finance: {
    icon: DollarSign,
    title: "No financial data",
    description: "Revenue and expense data will appear once orders start flowing.",
    actionLabel: "Record Expense",
  },
  customers: {
    icon: Users,
    title: "No customers yet",
    description: "Customer profiles are created automatically when orders come in.",
  },
  returns: {
    icon: RotateCcw,
    title: "No returns",
    description: "Returns and exchanges will be tracked here.",
  },
  settings: {
    icon: Settings,
    title: "Nothing to configure",
    description: "All settings are up to date.",
  },
};

interface EmptyStateProps {
  /** Optional context key to auto-fill icon, title, description */
  context?: string;
  icon?: LucideIcon;
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  context,
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const defaults = context ? contextDefaults[context] : undefined;
  const Icon = icon ?? defaults?.icon ?? Inbox;
  const displayTitle = title ?? defaults?.title ?? "No data";
  const displayDescription = description ?? defaults?.description;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center",
        className
      )}
    >
      <div className="rounded-full bg-muted p-5 mb-4">
        <Icon className="h-10 w-10 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold">{displayTitle}</h3>
      {displayDescription && (
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm leading-relaxed">
          {displayDescription}
        </p>
      )}
      {action && (
        <Button onClick={action.onClick} className="mt-5">
          {action.label}
        </Button>
      )}
    </div>
  );
}
