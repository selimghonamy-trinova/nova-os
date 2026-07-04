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
  DollarSign,
  Settings,
  PanelLeftClose,
  PanelLeft,
  Sun,
  Moon,
  LogOut,
  Users,
  RotateCcw,
} from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuth, type UserRole } from "@/lib/hooks/use-auth";
import { hasAccess } from "@/components/layout/role-guard";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  resource: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const homeItem: NavItem = {
  label: "Home",
  href: "/home",
  icon: Home,
  resource: "home",
};

const navGroups: NavGroup[] = [
  {
    title: "Main",
    items: [
      { label: "Orders", href: "/orders", icon: ShoppingCart, resource: "orders" },
      { label: "Inventory", href: "/inventory", icon: Package, resource: "inventory" },
      { label: "Shipping", href: "/shipping", icon: Truck, resource: "shipping" },
      { label: "Order Ops", href: "/order-ops", icon: Truck, resource: "orders" },
      { label: "Customers", href: "/customers", icon: Users, resource: "customers" },
      { label: "Returns", href: "/returns", icon: RotateCcw, resource: "returns" },
    ],
  },
  {
    title: "Insights",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3, resource: "analytics" },
      { label: "Product Analysis", href: "/product-analysis", icon: BarChart3, resource: "analytics" },
      { label: "Finance", href: "/finance", icon: DollarSign, resource: "finance" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Settings", href: "/settings", icon: Settings, resource: "settings" },
    ],
  },
];

function useCollapsed() {
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    const stored = localStorage.getItem("sidebar-collapsed");
    if (stored !== null) {
      setCollapsed(stored === "true");
    }
  }, []);

  const toggle = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", String(next));
      return next;
    });
  }, []);

  return { collapsed, toggle };
}

interface SidebarProps {
  role: UserRole;
  mobile?: boolean;
}

export function Sidebar({ role, mobile = false }: SidebarProps) {
  const pathname = usePathname();
  const { collapsed, toggle } = useCollapsed();
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  if (!user) return null;

  // In mobile mode, never show collapsed and always show the sidebar
  const isCollapsed = mobile ? false : collapsed;

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <aside
      className={cn(
        "flex flex-col bg-card h-screen transition-all duration-300",
        mobile
          ? "w-full border-r-0"
          : cn(
              "hidden md:flex border-r sticky top-0",
              isCollapsed ? "w-[68px]" : "w-[240px]"
            )
      )}
    >
      {/* Logo */}
      <div className={cn("flex items-center h-14 px-4", isCollapsed && "justify-center")}>
        <Link href="/home" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
            N
          </div>
          {!isCollapsed && (
            <span className="font-semibold text-lg tracking-tight">NOVA OS</span>
          )}
        </Link>
      </div>

      <Separator />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-6">
        <TooltipProvider delayDuration={0}>
          {/* Home item — always visible */}
          <div className="space-y-1">
            {(() => {
              const isHomeActive = pathname === "/home" || pathname === "/";
              const HomeIcon = homeItem.icon;

              const homeLinkContent = (
                <Link
                  href={homeItem.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isHomeActive
                      ? "bg-primary/10 text-primary border-l-2 border-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    isCollapsed && "justify-center px-2 border-l-0"
                  )}
                >
                  <HomeIcon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{homeItem.label}</span>}
                </Link>
              );

              if (isCollapsed) {
                return (
                  <Tooltip>
                    <TooltipTrigger asChild>{homeLinkContent}</TooltipTrigger>
                    <TooltipContent side="right">Home</TooltipContent>
                  </Tooltip>
                );
              }
              return homeLinkContent;
            })()}
          </div>

          <Separator className="mx-2" />

          {navGroups.map((group, groupIdx) => {
            const visibleItems = group.items.filter((item) =>
              hasAccess(role, item.resource)
            );
            if (visibleItems.length === 0) return null;

            return (
              <React.Fragment key={group.title}>
                {groupIdx > 0 && <Separator className="mx-2" />}
                <div className="space-y-1">
                  {!isCollapsed && (
                    <p className="px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                      {group.title}
                    </p>
                  )}
                  {visibleItems.map((item) => {
                    const isActive = pathname.startsWith(item.href);
                    const Icon = item.icon;

                    const linkContent = (
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-primary/10 text-primary border-l-2 border-primary"
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                          isCollapsed && "justify-center px-2 border-l-0"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>{item.label}</span>}
                      </Link>
                    );

                    if (isCollapsed) {
                      return (
                        <Tooltip key={item.href}>
                          <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                          <TooltipContent side="right">
                            {item.label}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return (
                      <React.Fragment key={item.href}>
                        {linkContent}
                      </React.Fragment>
                    );
                  })}
                </div>
              </React.Fragment>
            );
          })}
        </TooltipProvider>
      </nav>

      <Separator />

      {/* Bottom section */}
      <div className={cn("p-2 space-y-1", isCollapsed && "flex flex-col items-center")}>
        {/* Theme toggle */}
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={isCollapsed ? "icon" : "default"}
                className={cn("w-full", !isCollapsed && "justify-start gap-3")}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                {!isCollapsed && <span suppressHydrationWarning>Toggle theme</span>}
              </Button>
            </TooltipTrigger>
            {isCollapsed && (
              <TooltipContent side="right">Toggle theme</TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>

        {/* User info */}
        <div
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 bg-muted/50",
            isCollapsed && "justify-center px-0 bg-transparent"
          )}
        >
          <Avatar className="h-8 w-8 ring-2 ring-primary/20">
            <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">{initials}</AvatarFallback>
          </Avatar>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 capitalize">
                {user.role}
              </Badge>
            </div>
          )}
        </div>

        {/* Logout */}
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={isCollapsed ? "icon" : "default"}
                className={cn(
                  "w-full text-muted-foreground",
                  !isCollapsed && "justify-start gap-3"
                )}
                onClick={logout}
              >
                <LogOut className="h-4 w-4" />
                {!isCollapsed && <span>Logout</span>}
              </Button>
            </TooltipTrigger>
            {isCollapsed && (
              <TooltipContent side="right">Logout</TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>

        {/* Collapse toggle — hidden in mobile mode */}
        {!mobile && (
          <>
            <Separator />
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size={isCollapsed ? "icon" : "default"}
                    className={cn("w-full", !isCollapsed && "justify-start gap-3")}
                    onClick={toggle}
                  >
                    {isCollapsed ? (
                      <PanelLeft className="h-4 w-4" />
                    ) : (
                      <>
                        <PanelLeftClose className="h-4 w-4" />
                        <span>Collapse</span>
                      </>
                    )}
                  </Button>
                </TooltipTrigger>
                {isCollapsed && (
                  <TooltipContent side="right">Expand sidebar</TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </>
        )}
      </div>
    </aside>
  );
}
