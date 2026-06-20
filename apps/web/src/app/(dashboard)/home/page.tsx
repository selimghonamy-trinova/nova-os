"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  ArrowRight,
  Printer,
  Truck,
  DollarSign,
  Users,
  BarChart3,
  ShoppingCart,
  Package,
  Banknote,
  TrendingUp,
  Calendar,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/common/kpi-card";
import { useAuth } from "@/lib/hooks/use-auth";
import { homeDashboardData } from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const todayKpiIcons = [Banknote, ShoppingCart, Package, DollarSign];
const monthKpiIcons = [TrendingUp, ShoppingCart, DollarSign, TrendingUp];

function statusBadge(status: string) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    delivered: { label: "Delivered", variant: "default" },
    pending: { label: "Pending", variant: "secondary" },
    in_transit: { label: "In Transit", variant: "outline" },
    cancelled: { label: "Cancelled", variant: "destructive" },
  };
  const info = map[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={info.variant} className="text-[10px] shrink-0">{info.label}</Badge>;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function HomePage() {
  const { user } = useAuth();
  const today = new Date();
  const formattedDate = format(today, "EEEE, MMMM d, yyyy");
  const firstName = user.name.split(" ")[0];
  const pipelineTotal = homeDashboardData.shippingPipeline.reduce((s, p) => s + p.count, 0);

  return (
    <div className="space-y-6">
      {/* ----------------------------------------------------------------- */}
      {/* Welcome Header                                                    */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
            <Calendar className="h-3.5 w-3.5" />
            {formattedDate}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/orders">
              <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
              View Orders
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/shipping">
              <Truck className="mr-1.5 h-3.5 w-3.5" />
              Check Shipping
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/finance">
              <DollarSign className="mr-1.5 h-3.5 w-3.5" />
              Review P&L
            </Link>
          </Button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Live Status Strip                                                 */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {homeDashboardData.systemStatus.map((sys) => (
              <div key={sys.name} className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                </span>
                <span className="font-medium">{sys.name}:</span>
                <span className="text-muted-foreground">
                  {sys.status === "connected" ? "Connected" : sys.status} &middot; {sys.detail}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* KPI Grid — Today's Performance                                    */}
      {/* ----------------------------------------------------------------- */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Today&apos;s Performance
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {homeDashboardData.todayKpis.map((kpi, i) => (
            <KpiCard
              key={kpi.title}
              title={kpi.title}
              value={kpi.value}
              change={kpi.change}
              trend={kpi.trend}
              icon={todayKpiIcons[i]}
            />
          ))}
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* KPI Grid — This Month                                             */}
      {/* ----------------------------------------------------------------- */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          This Month
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {homeDashboardData.monthKpis.map((kpi, i) => (
            <KpiCard
              key={kpi.title}
              title={kpi.title}
              value={kpi.value}
              change={kpi.change}
              trend={kpi.trend}
              icon={monthKpiIcons[i]}
            />
          ))}
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Three-Column Section                                              */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-10">
        {/* Left — Recent Orders (40%) */}
        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Recent Orders</CardTitle>
            <Link
              href="/orders"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {homeDashboardData.recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href="/orders"
                  className="flex items-center justify-between px-6 py-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-medium text-muted-foreground">
                      {order.id}
                    </span>
                    <span className="text-sm truncate">{order.customer}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-semibold">{order.amount}</span>
                    {statusBadge(order.status)}
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Center — Shipping Pipeline (30%) */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Shipping Pipeline</CardTitle>
            <Link
              href="/shipping"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              View shipments <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {homeDashboardData.shippingPipeline.map((stage) => {
              const pct = pipelineTotal > 0 ? (stage.count / pipelineTotal) * 100 : 0;
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{stage.label}</span>
                    <span className="font-semibold">{stage.count}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="pt-2 border-t">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Total Active</span>
                <span className="font-bold">{pipelineTotal}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right — Quick Actions (30%) */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/shipping">
                <Printer className="h-4 w-4 text-muted-foreground" />
                Print AWBs (3 pending)
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/shipping">
                <Truck className="h-4 w-4 text-muted-foreground" />
                Request Pickup
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/finance">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                Record Expense
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/customers">
                <Users className="h-4 w-4 text-muted-foreground" />
                View Customers
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/analytics">
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
                Full Analytics
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Revenue Trend (7-day)                                             */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Revenue Trend (Last 7 Days)</CardTitle>
          <Link
            href="/analytics"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Full analytics <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={homeDashboardData.revenueTrend}>
                <defs>
                  <linearGradient id="homeRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12 }}
                  className="text-muted-foreground"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  className="text-muted-foreground"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: number) => [`EGP ${value.toLocaleString()}`, "Revenue"]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#6366f1"
                  fill="url(#homeRevGrad)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#6366f1" }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
