"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ShoppingCart,
  Package,
  Truck,
  BarChart3,
  MoreHorizontal,
  DollarSign,
  Settings,
  Users,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { hasAccess } from "@/components/layout/role-guard";
import type { UserRole } from "@/lib/hooks/use-auth";

interface TabItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  resource: string;
}

const mainTabs: TabItem[] = [
  { label: "Home", href: "/home", icon: Home, resource: "home" },
  { label: "Orders", href: "/orders", icon: ShoppingCart, resource: "orders" },
  { label: "Shipping", href: "/shipping", icon: Truck, resource: "shipping" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, resource: "analytics" },
];

const moreTabs: TabItem[] = [
  { label: "Inventory", href: "/inventory", icon: Package, resource: "inventory" },
  { label: "Customers", href: "/customers", icon: Users, resource: "customers" },
  { label: "Returns", href: "/returns", icon: RotateCcw, resource: "returns" },
  { label: "Finance", href: "/finance", icon: DollarSign, resource: "finance" },
  { label: "Settings", href: "/settings", icon: Settings, resource: "settings" },
];

interface MobileNavProps {
  role: UserRole;
}

export function MobileNav({ role }: MobileNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);

  const visibleTabs = mainTabs.filter((tab) => hasAccess(role, tab.resource));
  const visibleMoreTabs = moreTabs.filter((tab) => hasAccess(role, tab.resource));

  // Check if any "more" item is active
  const moreIsActive = moreTabs.some((tab) => pathname.startsWith(tab.href));

  return (
    <>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center justify-around h-16 px-2">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-w-0 flex-1 py-2 text-xs transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}

          {/* More button */}
          {visibleMoreTabs.length > 0 && (
            <button
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 min-w-0 flex-1 py-2 text-xs transition-colors",
                moreIsActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span>More</span>
            </button>
          )}
        </div>
      </nav>

      {/* More sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
            <SheetDescription>Additional navigation options</SheetDescription>
          </SheetHeader>
          <div className="grid gap-2 py-4">
            {visibleMoreTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = pathname.startsWith(tab.href);

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
