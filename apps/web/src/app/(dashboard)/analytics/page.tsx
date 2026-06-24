"use client";

import * as React from "react";
import Link from "next/link";
import { subDays, format } from "date-fns";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/common/kpi-card";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { useAnalyticsOverview } from "@/lib/hooks/use-analytics";
import { usePnl } from "@/lib/hooks/use-finance";
import { formatCurrency } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Shipping donut color map
// ---------------------------------------------------------------------------

const SHIPPING_COLORS: Record<string, string> = {
  delivered: "#22c55e",
  in_transit: "#6366f1",
  out_for_delivery: "#3b82f6",
  returned: "#ef4444",
  pending: "#f59e0b",
  cancelled: "#9ca3af",
};

function shippingColor(status: string) {
  return SHIPPING_COLORS[status] ?? "#9ca3af";
}

// ---------------------------------------------------------------------------
// Waterfall helpers
// ---------------------------------------------------------------------------

interface WaterfallEntry {
  name: string;
  value: number;
  type: "positive" | "negative" | "total";
}

function buildWaterfallBars(entries: WaterfallEntry[]) {
  let running = 0;
  return entries.map((d) => {
    if (d.type === "total") {
      return { ...d, base: 0, bar: d.value };
    }
    const base = running;
    running += d.value;
    if (d.type === "negative") {
      return { ...d, base: running, bar: Math.abs(d.value) };
    }
    return { ...d, base, bar: d.value };
  });
}

function waterfallColor(type: string) {
  if (type === "positive") return "#22c55e";
  if (type === "negative") return "#ef4444";
  return "#6366f1";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AnalyticsPage() {
  const today = new Date();
  const [range, setRange] = React.useState({
    from: new Date("2026-06-01").toISOString(),
    to: today.toISOString(),
  });

  const params = {
    from: format(new Date(range.from), "yyyy-MM-dd"),
    to: format(new Date(range.to), "yyyy-MM-dd"),
  };

  const { data, isLoading, error } = useAnalyticsOverview(params);
  const { data: pnlData, isLoading: pnlLoading } = usePnl(params);

  // --- Derived data ---

  const kpis = data?.kpis;

  // Revenue chart from daily array
  const revenueChartData = React.useMemo(
    () =>
      (data?.daily ?? []).map((d: any) => ({
        date: d.date,
        revenue: Number(d.revenue),
      })),
    [data?.daily],
  );

  // Orders stacked bar from daily array
  const ordersChartData = React.useMemo(
    () =>
      (data?.daily ?? []).map((d: any) => ({
        date: d.date,
        fulfilled: Number(d.fulfilled),
        unfulfilled: Number(d.unfulfilled),
        partial: Number(d.partial),
      })),
    [data?.daily],
  );

  // Shipping donut from shipping array
  const shippingData = React.useMemo(
    () =>
      (data?.shipping ?? []).map((s: any) => ({
        name: s.status,
        value: Number(s.count),
        color: shippingColor(s.status),
      })),
    [data?.shipping],
  );

  const shippingTotal = shippingData.reduce(
    (sum: number, d: any) => sum + d.value,
    0,
  );

  // COD from shipping array
  const codStats = React.useMemo(() => {
    let expected = 0;
    let collected = 0;
    for (const s of data?.shipping ?? []) {
      expected += Number(s.codExpected ?? 0);
      collected += Number(s.codCollected ?? 0);
    }
    const rate = expected > 0 ? Math.round((collected / expected) * 100) : 0;
    return { expected, collected, rate };
  }, [data?.shipping]);

  // P&L waterfall from usePnl
  const waterfallEntries = React.useMemo<WaterfallEntry[]>(() => {
    if (!pnlData) return [];
    return [
      { name: "Revenue", value: Number(pnlData.revenue?.netRevenue ?? 0), type: "positive" },
      { name: "COGS", value: -Number(pnlData.cogs?.total ?? 0), type: "negative" },
      { name: "Marketing", value: -Number(pnlData.marketing?.total ?? 0), type: "negative" },
      { name: "Operating", value: -Number(pnlData.operating?.total ?? 0), type: "negative" },
      { name: "Net Profit", value: Number(pnlData.netProfit ?? 0), type: "total" },
    ];
  }, [pnlData]);

  const waterfallBars = React.useMemo(
    () => buildWaterfallBars(waterfallEntries),
    [waterfallEntries],
  );

  // --- Loading state ---

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Skeleton className="h-80 lg:col-span-3" />
          <Skeleton className="h-80 lg:col-span-2" />
        </div>
      </div>
    );
  }

  // --- Error state ---

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-sm text-destructive">
              Failed to load analytics data. Please try again later.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
      </div>

      {/* KPI Row 1 — 3 cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(Number(kpis.totalRevenue))}
        />
        <KpiCard
          title="Total Orders"
          value={String(kpis.totalOrders)}
        />
        <KpiCard
          title="Avg Order Value"
          value={formatCurrency(Number(kpis.avgOrderValue))}
        />
      </div>

      {/* KPI Row 2 — 4 cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Paid Orders" value={String(kpis.paidOrders)} />
        <KpiCard title="Pending Orders" value={String(kpis.pendingOrders)} />
        <KpiCard title="Unique Customers" value={String(kpis.uniqueCustomers)} />
        <KpiCard title="Return Rate" value={`${kpis.returnRate}%`} />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Revenue chart (60%) */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: number) => [`EGP ${value.toLocaleString()}`, undefined]}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#6366f1"
                    fill="#6366f1"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Orders stacked bar (40%) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ordersChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                  <Bar dataKey="fulfilled" name="Fulfilled" stackId="orders" fill="#22c55e" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="partial" name="Partial" stackId="orders" fill="#f59e0b" />
                  <Bar dataKey="unfulfilled" name="Unfulfilled" stackId="orders" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Meta Ads — Empty state */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Meta Ads Performance</CardTitle>
            <Link
              href="/analytics/ads"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              View all campaigns <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-muted-foreground">
                Connect Meta Ads to see campaign data
              </p>
              <Link
                href="/settings/integrations"
                className="mt-2 text-sm text-primary hover:underline"
              >
                Go to Settings &gt; Integrations
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Shipping Overview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Shipping Overview</CardTitle>
            <Link
              href="/shipping"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              View shipments <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={shippingData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="name"
                  >
                    {shippingData.map((entry: any) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  {/* Center label */}
                  <text
                    x="50%"
                    y="48%"
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-foreground text-2xl font-bold"
                  >
                    {shippingTotal.toLocaleString()}
                  </text>
                  <text
                    x="50%"
                    y="60%"
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-muted-foreground text-xs"
                  >
                    shipments
                  </text>
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap justify-center gap-4 text-sm">
              {shippingData.map((d: any) => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="text-muted-foreground">{d.name}</span>
                  <span className="font-medium">{d.value}</span>
                </div>
              ))}
            </div>

            {/* COD Collection Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">COD Collection</span>
                <span className="font-medium">{codStats.rate}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${codStats.rate}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3 — P&L Waterfall */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Profit &amp; Loss</CardTitle>
          <Link
            href="/finance"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            View full P&amp;L <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {pnlLoading ? (
            <Skeleton className="h-80 w-full" />
          ) : waterfallBars.length > 0 ? (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterfallBars} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: number, name: string) => {
                      if (name === "base") return [null, null];
                      return [`EGP ${value.toLocaleString()}`, "Amount"];
                    }}
                  />
                  {/* Invisible base bar */}
                  <Bar dataKey="base" stackId="waterfall" fill="transparent" />
                  {/* Visible value bar */}
                  <Bar dataKey="bar" stackId="waterfall" radius={[4, 4, 0, 0]}>
                    {waterfallBars.map((entry, index) => (
                      <Cell key={index} fill={waterfallColor(entry.type)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <p className="text-sm text-muted-foreground">No P&amp;L data available</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
