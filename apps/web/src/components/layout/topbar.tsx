"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Bell, Menu } from "lucide-react";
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
  "/orders": "Orders",
  "/inventory": "Inventory",
  "/shipping": "Shipping",
  "/analytics": "Analytics",
  "/finance": "Finance",
  "/settings": "Settings",
};

function getPageTitle(pathname: string): string {
  for (const [path, title] of Object.entries(pageTitles)) {
    if (pathname.startsWith(path)) return title;
  }
  return "Dashboard";
}

interface TopbarProps {
  title?: string;
}

export function Topbar({ title }: TopbarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [lastSynced] = React.useState(() => new Date());

  const displayTitle = title || getPageTitle(pathname);

  const minutesAgo = Math.max(
    0,
    Math.floor((Date.now() - lastSynced.getTime()) / 60_000)
  );
  const syncText =
    minutesAgo < 1 ? "Last synced: just now" : `Last synced: ${minutesAgo}m ago`;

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

        {/* Page title */}
        <h1 className="text-lg font-semibold">{displayTitle}</h1>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-4">
          <span className="hidden sm:inline-block text-xs text-muted-foreground">
            {syncText}
          </span>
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
