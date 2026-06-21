"use client";

import * as React from "react";
import Link from "next/link";
import { format, subDays } from "date-fns";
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
  Banknote,
  TrendingUp,
  Calendar,
  Package,
  Clock,
  AlertCircle,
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
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/hooks/use-auth";
import { useAnalyticsOverview } from "@/lib/hooks/use-analytics";
import { useOrders } from "@/lib/hooks/use-orders";
import { formatCurrency, formatNumber, formatNovaOsId } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    delivered: { label: "Delivered", variant: "default" },
    fulfilled: { label: "Fulfilled", variant: "default" },
    pending: { label: "Pending", variant: "secondary" },
    unfulfilled: { label: "Unfulfilled", variant: "secondary" },
    in_transit: { label: "In Transit", variant: "outline" },
    partially_fulfilled: { label: "Partial", variant: "outline" },
    cancelled: { label: "Cancelled", variant: "destructive" },
  };
  const info = map[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={info.variant} className="text-[10px] shrink-0">{info.label}</Badge>;
}

// Static system status strip
const systemStatus = [
  { name: "Shopify", detail: "Connected" },
  { name: "Bosta", detail: "Connected" },
  { name: "Meta Ads", detail: "Awaiting setup" },
];

// Shipping pipeline color/label map
const shippingStatusColors: Record<string, string> = {
  delivered: "#22c55e",
  in_transit: "#3b82f6",
  out_for_delivery: "#f59e0b",
  pending: "#9ca3af",
  returned: "#ef4444",
  failed: "#ef4444",
};
const shippingStatusLabels: Record<string, string> = {
  delivered: "Delivered",
  in_transit: "In Transit",
  out_for_delivery: "Out for Delivery",
  pending: "Pending",
  returned: "Returned",
  failed: "Failed",
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function HomePage() {
  const { user } = useAuth();
  const today = new Date();
  const formattedDate = format(today, "EEEE, MMMM d, yyyy");
  const firstName = user.name.split(" ")[0];

  // Build date range: last 30 days
  const todayStr = format(today, "yyyy-MM-dd");
  const fromStr = format(subDays(today, 30), "yyyy-MM-dd");

  const {
    data: overview,
    isLoading: overviewLoading,
    isError: overviewError,
  } = useAnalyticsOverview({ from: fromStr, to: todayStr });

  const {
    data: ordersResponse,
    isLoading: ordersLoading,
    isError: ordersError,
  } = useOrders({ limit: "5", sortBy: "placed_at", sortOrder: "desc" });

  // Derive KPIs from overview
  const kpis = overview?.kpis;
  const totalRevenue = Number(kpis?.totalRevenue ?? 0);
  const totalOrders = Number(kpis?.totalOrders ?? 0);
  const avgOrderValue = Number(kpis?.avgOrderValue ?? 0);
  const uniqueCustomers = Number(kpis?.uniqueCustomers ?? 0);
  const paidOrders = Number(kpis?.paidOrders ?? 0);
  const pendingOrders = Number(kpis?.pendingOrders ?? 0);
  const returnCount = Number(kpis?.returnCount ?? 0);
  const returnRate = Number(kpis?.returnRate ?? 0);

  // Derive daily chart data
  const dailyData: { date: string; revenue: number }[] = React.useMemo(() => {
    const daily = overview?.daily ?? [];
    if (!Array.isArray(daily)) return [];
    return daily.map((d: any) => ({
      date: format(new Date(d.date), "MMM dd"),
      revenue: Number(d.revenue ?? 0),
    }));
  }, [overview]);

  // Build shipping pipeline from overview.shipping
  const shippingPipeline = React.useMemo(() => {
    const shipping = overview?.shipping ?? [];
    if (!Array.isArray(shipping) || shipping.length === 0) return [];
    return shipping.map((s: any) => ({
      label: shippingStatusLabels[s.status] ?? s.status,
      count: Number(s.count ?? 0),
      color: shippingStatusColors[s.status] ?? "#9ca3af",
    }));
  }, [overview]);

  const pipelineTotal = shippingPipeline.reduce(
    (sum: number, s: { count: number }) => sum + s.count,
    0
  );

  // Recent orders
  const recentOrders: any[] = React.useMemo(() => {
    if (!ordersResponse) return [];
    const raw = Array.isArray(ordersResponse) ? ordersResponse : (ordersResponse as any)?.data ?? [];
    return raw.slice(0, 5);
  }, [ordersResponse]);

  const isLoading = overviewLoading || ordersLoading;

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
            {systemStatus.map((sys) => (
              <div key={sys.name} className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                </span>
                <span className="font-medium">{sys.name}:</span>
                <span className="text-muted-foreground">{sys.detail}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* KPI Grid -- Performance (Last 30 Days)                            */}
      {/* ----------------------------------------------------------------- */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Performance (Last 30 Days)
        </p>
        {overviewLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-lg" />
            ))}
          </div>
        ) : overviewError ? (
          <div className="rounded-lg border p-6 text-center space-y-2">
            <AlertCircle className="h-6 w-6 text-destructive mx-auto" />
            <p className="text-sm text-destructive">Failed to load analytics data.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Total Revenue"
              value={formatCurrency(totalRevenue)}
              icon={Banknote}
            />
            <KpiCard
              title="Total Orders"
              value={formatNumber(totalOrders)}
              icon={ShoppingCart}
            />
            <KpiCard
              title="Unique Customers"
              value={formatNumber(uniqueCustomers)}
              icon={Users}
            />
            <KpiCard
              title="Avg Order Value"
              value={formatCurrency(avgOrderValue)}
              icon={DollarSign}
            />
          </div>
        )}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* KPI Grid -- Order Breakdown                                       */}
      {/* ----------------------------------------------------------------- */}
      {!overviewLoading && !overviewError && kpis && (
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Order Breakdown
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Paid Orders"
              value={formatNumber(paidOrders)}
              icon={Banknote}
            />
            <KpiCard
              title="Pending Orders"
              value={formatNumber(pendingOrders)}
              icon={Clock}
            />
            <KpiCard
              title="Returns"
              value={formatNumber(returnCount)}
              icon={Package}
            />
            <KpiCard
              title="Return Rate"
              value={`${returnRate.toFixed(1)}%`}
              icon={TrendingUp}
            />
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* Three-Column Section                                              */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-10">
        {/* Left -- Recent Orders (40%) */}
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
            {ordersLoading ? (
              <div className="space-y-0 divide-y">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="px-6 py-3">
                    <Skeleton className="h-5 w-full" />
                  </div>
                ))}
              </div>
            ) : ordersError ? (
              <div className="px-6 py-8 text-center">
                <p className="text-sm text-destructive">Failed to load orders.</p>
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="px-6 py-8 text-center">
                <p className="text-sm text-muted-foreground">No orders yet.</p>
              </div>
            ) : (
              <div className="divide-y">
                {recentOrders.map((order: any) => {
                  const orderId = order.novaOsNumber
                    ? formatNovaOsId(Number(order.novaOsNumber))
                    : order.id ?? "—";
                  const customer = order.customerName ?? order.customer?.name ?? "Unknown";
                  const amount = formatCurrency(Number(order.totalPrice ?? 0));
                  const status = order.fulfillmentStatus ?? order.status ?? "unfulfilled";

                  return (
                    <Link
                      key={order.id ?? order.novaOsNumber}
                      href="/orders"
                      className="flex items-center justify-between px-6 py-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs font-medium text-muted-foreground">
                          {orderId}
                        </span>
                        <span className="text-sm truncate">{customer}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-semibold">{amount}</span>
                        {statusBadge(status)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Center -- Shipping Pipeline (30%) */}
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
            {shippingPipeline.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Truck className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  Awaiting Bosta sync
                </p>
              </div>
            ) : (
              <>
                {shippingPipeline.map((stage: any) => {
                  const pct =
                    pipelineTotal > 0
                      ? (stage.count / pipelineTotal) * 100
                      : 0;
                  return (
                    <div key={stage.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {stage.label}
                        </span>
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
              </>
            )}
          </CardContent>
        </Card>

        {/* Right -- Quick Actions (30%) */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <Link href="/shipping">
                <Printer className="h-4 w-4 text-muted-foreground" />
                Print AWBs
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
      {/* Revenue Trend                                                     */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Revenue Trend</CardTitle>
          <Link
            href="/analytics"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Full analytics <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {overviewLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : dailyData.length === 0 ? (
            <div className="flex items-center justify-center h-48">
              <p className="text-sm text-muted-foreground">No revenue data available yet.</p>
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData}>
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
