"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip,
} from "recharts";
import {
  ArrowRight, Truck, DollarSign, Users, BarChart3, ShoppingCart,
  Banknote, TrendingUp, Calendar, Package, Clock, AlertCircle,
  RotateCcw, ArrowLeftRight, Percent,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/common/kpi-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/hooks/use-auth";
import { useAnalyticsOverview } from "@/lib/hooks/use-analytics";
import { useOrders } from "@/lib/hooks/use-orders";
import { usePnl } from "@/lib/hooks/use-finance";
import { apiClient } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency, formatNumber, formatNovaOsId } from "@/lib/utils";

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
    cancelled: { label: "Cancelled", variant: "destructive" },
  };
  const info = map[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={info.variant} className="text-[10px] shrink-0">{info.label}</Badge>;
}

const shippingStatusColors: Record<string, string> = {
  delivered: "#22c55e", in_transit: "#3b82f6", pending: "#9ca3af",
  picked_up: "#60a5fa", returned: "#ef4444", cancelled: "#dc2626",
};

export default function HomePage() {
  const { user } = useAuth();
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const fromStr = "2026-06-01";

  const { data: overview, isLoading: overviewLoading, isError: overviewError } = useAnalyticsOverview({ from: fromStr, to: todayStr });
  const { data: todayOverview } = useAnalyticsOverview({ from: todayStr, to: todayStr });
  const { data: pnlData } = usePnl({ from: fromStr, to: todayStr });
  const { data: ordersResponse, isLoading: ordersLoading } = useOrders({ limit: "5", sortBy: "placed_at", sortOrder: "desc" });
  const { data: shippingStats } = useQuery({
    queryKey: ["shipping", "stats"],
    queryFn: () => apiClient<any>("/api/shipping/stats"),
    refetchInterval: 30_000,
  });

  const kpis = overview?.kpis;
  const todayKpis = todayOverview?.kpis;
  const totalRevenue = Number(kpis?.totalRevenue ?? 0);
  const totalOrders = Number(kpis?.totalOrders ?? 0);
  const avgOrderValue = Number(kpis?.avgOrderValue ?? 0);
  const uniqueCustomers = Number(kpis?.uniqueCustomers ?? 0);
  const conversionRate = totalOrders > 0 && uniqueCustomers > 0 ? ((totalOrders / uniqueCustomers) * 100) : 0;

  const todayOrders = Number(todayKpis?.totalOrders ?? 0);
  const todayRevenue = Number(todayKpis?.totalRevenue ?? 0);
  const todayCustomers = Number(todayKpis?.uniqueCustomers ?? 0);

  const dailyData = React.useMemo(() => {
    return (overview?.daily ?? []).map((d: any) => ({
      date: format(new Date(d.date), "MMM dd"),
      revenue: Number(d.revenue ?? 0),
      orders: Number(d.orders ?? 0),
    }));
  }, [overview]);

  const shippingPipeline = React.useMemo(() => {
    const shipping = overview?.shipping ?? [];
    if (!Array.isArray(shipping)) return [];
    return shipping.map((s: any) => ({
      label: s.status?.replace(/_/g, " ") ?? s.status,
      count: Number(s.count ?? 0),
      color: shippingStatusColors[s.status] ?? "#9ca3af",
    }));
  }, [overview]);
  const pipelineTotal = shippingPipeline.reduce((sum: number, s: any) => sum + s.count, 0);

  const recentOrders: any[] = React.useMemo(() => {
    if (!ordersResponse) return [];
    return (ordersResponse as any)?.data?.slice(0, 5) ?? [];
  }, [ordersResponse]);

  const grossProfit = Number(pnlData?.grossProfit ?? 0);
  const netProfit = Number(pnlData?.netProfit ?? 0);
  const shippingCost = Number(pnlData?.cogs?.bostaShipping ?? pnlData?.cogs?.shipping ?? 0);
  const dl = pnlData?.deliveryOutcomes;
  const returnRate = dl?.returnRate ?? 0;
  const deliveredOrders = dl?.successfulOrders ?? 0;
  const returnedOrders = dl?.returnedOrders ?? 0;

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{getGreeting()}, {user.name.split(" ")[0]}</h1>
          <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
            <Calendar className="h-3.5 w-3.5" />{format(today, "EEEE, MMMM d, yyyy")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><Link href="/orders"><ShoppingCart className="mr-1.5 h-3.5 w-3.5" />Orders</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/shipping"><Truck className="mr-1.5 h-3.5 w-3.5" />Shipping</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/finance"><DollarSign className="mr-1.5 h-3.5 w-3.5" />Finance</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/analytics"><BarChart3 className="mr-1.5 h-3.5 w-3.5" />Analytics</Link></Button>
        </div>
      </div>

      {/* System Status */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {[{ name: "Shopify", detail: "Connected" }, { name: "Bosta", detail: "Connected" }, { name: "Meta Ads", detail: "Awaiting setup" }].map((sys) => (
              <div key={sys.name} className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${sys.detail === "Connected" ? "bg-green-400" : "bg-yellow-400"} opacity-75`} />
                  <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${sys.detail === "Connected" ? "bg-green-500" : "bg-yellow-500"}`} />
                </span>
                <span className="font-medium">{sys.name}:</span>
                <span className="text-muted-foreground">{sys.detail}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* TODAY'S OVERVIEW */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Today&apos;s Overview</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard title="Orders Today" value={formatNumber(todayOrders)} icon={ShoppingCart} />
          <KpiCard title="Revenue Today" value={formatCurrency(todayRevenue)} icon={Banknote} />
          <KpiCard title="Customers Today" value={formatNumber(todayCustomers)} icon={Users} />
          <KpiCard title="Avg Order Value" value={formatCurrency(todayOrders > 0 ? todayRevenue / todayOrders : 0)} icon={DollarSign} />
        </div>
      </div>

      {/* PERIOD KPIs (June 1 – today) */}
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">June 2026 Performance</p>
        {overviewLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
        ) : overviewError ? (
          <div className="rounded-lg border p-6 text-center"><AlertCircle className="h-6 w-6 text-destructive mx-auto" /><p className="text-sm text-destructive mt-2">Failed to load analytics.</p></div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard title="Total Revenue" value={formatCurrency(totalRevenue)} icon={Banknote} />
            <KpiCard title="Total Orders" value={formatNumber(totalOrders)} icon={ShoppingCart} />
            <KpiCard title="Unique Customers" value={formatNumber(uniqueCustomers)} icon={Users} />
            <KpiCard title="Repeat Rate" value={`${conversionRate.toFixed(1)}%`} icon={Percent} />
          </div>
        )}
      </div>

      {/* Financial + Delivery Snapshot */}
      {pnlData && (
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Financial & Delivery Snapshot</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard title="Gross Profit" value={formatCurrency(grossProfit)} icon={TrendingUp} />
            <KpiCard title="Bosta Shipping" value={formatCurrency(shippingCost)} icon={Truck} />
            <KpiCard title="Delivered" value={String(deliveredOrders)} icon={ShoppingCart} />
            <KpiCard title="Return Rate" value={`${(returnRate * 100).toFixed(1)}%`} icon={RotateCcw} />
          </div>
        </div>
      )}

      {/* Three-column section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-10">
        {/* Recent Orders */}
        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Recent Orders</CardTitle>
            <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">View all<ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent className="p-0">
            {ordersLoading ? (
              <div className="space-y-0 divide-y">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="px-6 py-3"><Skeleton className="h-5 w-full" /></div>)}</div>
            ) : recentOrders.length === 0 ? (
              <div className="px-6 py-8 text-center"><p className="text-sm text-muted-foreground">No orders yet.</p></div>
            ) : (
              <div className="divide-y">
                {recentOrders.map((order: any) => (
                  <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between px-6 py-3 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-medium text-muted-foreground">{formatNovaOsId(order.novaOsNumber)}</span>
                      <span className="text-sm truncate">{order.customerName ?? "Unknown"}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold">{formatCurrency(Number(order.totalPrice ?? 0))}</span>
                      {statusBadge(order.fulfillmentStatus ?? "unfulfilled")}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Shipping Pipeline */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Shipping Pipeline</CardTitle>
            <Link href="/shipping" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">View<ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {shippingPipeline.length === 0 ? (
              <div className="py-6 text-center"><Truck className="h-8 w-8 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">No shipping data</p></div>
            ) : (
              <>
                {shippingPipeline.map((stage: any) => {
                  const pct = pipelineTotal > 0 ? (stage.count / pipelineTotal) * 100 : 0;
                  return (
                    <div key={stage.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground capitalize">{stage.label}</span>
                        <span className="font-semibold">{stage.count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: stage.color }} />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t flex justify-between text-sm">
                  <span className="font-medium">Total</span>
                  <span className="font-bold">{pipelineTotal}</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-base">Quick Stats</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Avg Order Value</span><span className="font-semibold">{formatCurrency(avgOrderValue)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Paid Orders</span><span className="font-semibold">{formatNumber(Number(kpis?.paidOrders ?? 0))}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Pending Orders</span><span className="font-semibold">{formatNumber(Number(kpis?.pendingOrders ?? 0))}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Returns</span><span className="font-semibold">{formatNumber(Number(kpis?.returnCount ?? 0))}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Return Rate</span><span className="font-semibold">{(Number(kpis?.returnRate ?? 0) * 100).toFixed(1)}%</span></div>
            <div className="pt-2 border-t flex justify-between text-sm"><span className="text-muted-foreground">Shipping Cost / Order</span><span className="font-semibold">{totalOrders > 0 ? formatCurrency(shippingCost / totalOrders) : "—"}</span></div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Trend */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Revenue Trend (June 2026)</CardTitle>
          <Link href="/analytics" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">Full analytics<ArrowRight className="h-3.5 w-3.5" /></Link>
        </CardHeader>
        <CardContent>
          {overviewLoading ? <Skeleton className="h-48 w-full" /> : dailyData.length === 0 ? (
            <div className="flex items-center justify-center h-48"><p className="text-sm text-muted-foreground">No data yet.</p></div>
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
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(value: number) => [`EGP ${value.toLocaleString()}`, "Revenue"]} />
                  <Area type="monotone" dataKey="revenue" stroke="#6366f1" fill="url(#homeRevGrad)" strokeWidth={2} dot={{ r: 3, fill: "#6366f1" }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
