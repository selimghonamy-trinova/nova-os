"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Sidebar } from "@/components/layout/sidebar";
import { useAuth } from "@/lib/hooks/use-auth";

const pageTitles: Record<string, string> = {
  "/home": "Home",
  "/orders": "Orders",
  "/inventory": "Inventory",
  "/shipping": "Shipping",
  "/customers": "Customers",
  "/returns": "Returns",
  "/analytics": "Analytics",
  "/finance": "Finance",
  "/settings": "Settings",
};

// Maps sub-paths to parent section + readable label
const subPageLabels: Record<string, { parent: string; label: string }> = {
  "/analytics/ads": { parent: "/analytics", label: "Ad Campaigns" },
  "/analytics/products": { parent: "/analytics", label: "Products" },
  "/finance/expenses": { parent: "/finance", label: "Expenses" },
  "/finance/pl": { parent: "/finance", label: "P&L" },
  "/settings/integrations": { parent: "/settings", label: "Integrations" },
};

interface BreadcrumbItem {
  label: string;
  href?: string;
}

function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  // Check for known sub-pages first
  for (const [path, info] of Object.entries(subPageLabels)) {
    if (pathname.startsWith(path)) {
      const parentLabel = pageTitles[info.parent] ?? "Dashboard";
      return [
        { label: parentLabel, href: info.parent },
        { label: info.label },
      ];
    }
  }

  // Single-level page
  for (const [path, title] of Object.entries(pageTitles)) {
    if (pathname.startsWith(path)) {
      return [{ label: title }];
    }
  }

  return [{ label: "Dashboard" }];
}

interface TopbarProps {
  title?: string;
}

export function Topbar({ title }: TopbarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [lastSynced] = React.useState(() => new Date());

  if (!user) return null;

  const breadcrumbs = getBreadcrumbs(pathname);
  const displayTitle = title || breadcrumbs[breadcrumbs.length - 1].label;

  const minutesAgo = Math.max(
    0,
    Math.floor((Date.now() - lastSynced.getTime()) / 60_000)
  );
  const syncText =
    minutesAgo < 1 ? "Just now" : `${minutesAgo}m ago`;
  const isHealthy = minutesAgo < 5;

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-4 md:px-6">
        {/* Mobile hamburger */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Open menu</span>
        </Button>

        {/* Breadcrumbs / Page title */}
        <div className="flex items-center gap-1.5">
          {breadcrumbs.length > 1 ? (
            breadcrumbs.map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-lg font-semibold">{crumb.label}</span>
                )}
              </React.Fragment>
            ))
          ) : (
            <h1 className="text-lg font-semibold">{displayTitle}</h1>
          )}
        </div>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-4">
          {/* Sync indicator */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <span className="relative flex h-2 w-2">
              {isHealthy && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  isHealthy ? "bg-green-500" : "bg-amber-500"
                }`}
              />
            </span>
            <span>Synced {syncText}</span>
          </div>
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5" />
            <span className="sr-only">Notifications</span>
          </Button>
        </div>
      </header>

      {/* Mobile sidebar sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-[280px]">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Main navigation menu</SheetDescription>
          </SheetHeader>
          <div onClick={() => setMobileOpen(false)}>
            <Sidebar role={user.role} mobile />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
