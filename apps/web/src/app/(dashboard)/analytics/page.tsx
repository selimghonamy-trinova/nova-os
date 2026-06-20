"use client";

import * as React from "react";
import Link from "next/link";
import { subDays } from "date-fns";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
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
import { KpiCard } from "@/components/common/kpi-card";
import { DateRangePicker } from "@/components/common/date-range-picker";
import {
  dashboardKpis,
  revenueAdSpendData,
  ordersChartData,
  roasChartData,
  topCampaigns,
  shippingData,
  codCollectionRate,
  waterfallData,
} from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// Waterfall helpers
// ---------------------------------------------------------------------------

function buildWaterfallBars() {
  let running = 0;
  return waterfallData.map((d) => {
    if (d.type === "total") {
      return { ...d, base: 0, bar: d.value };
    }
    const base = running;
    running += d.value;
    if (d.type === "negative") {
      return { ...d, base: running, bar: Math.abs(d.value) };
    }
    // positive
    return { ...d, base, bar: d.value };
  });
}

const waterfallBars = buildWaterfallBars();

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
    from: subDays(today, 6).toISOString(),
    to: today.toISOString(),
  });

  const shippingTotal = shippingData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
      </div>

      {/* KPI Row 1 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {dashboardKpis.row1.map((kpi) => (
          <KpiCard
            key={kpi.title}
            title={kpi.title}
            value={kpi.value}
            change={kpi.change}
            trend={kpi.trend}
          />
        ))}
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardKpis.row2.map((kpi) => (
          <KpiCard
            key={kpi.title}
            title={kpi.title}
            value={kpi.value}
            change={kpi.change}
            trend={kpi.trend}
          />
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Revenue & Ad Spend (60%) */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Revenue &amp; Ad Spend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueAdSpendData}>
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
                  <Line
                    type="monotone"
                    dataKey="adSpend"
                    name="Ad Spend"
                    stroke="#f59e0b"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Orders (40%) */}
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
        {/* Meta Ads Performance */}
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
          <CardContent className="space-y-4">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={roasChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} domain={[0, 6]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)}x`, "ROAS"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="roas"
                    name="ROAS"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Top campaigns mini table */}
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Campaign</th>
                    <th className="px-3 py-2 font-medium text-right">Spend</th>
                    <th className="px-3 py-2 font-medium text-right">ROAS</th>
                  </tr>
                </thead>
                <tbody>
                  {topCampaigns.map((c) => (
                    <tr key={c.name} className="border-b last:border-0">
                      <td className="px-3 py-2 truncate max-w-[180px]">{c.name}</td>
                      <td className="px-3 py-2 text-right">EGP {c.spend.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-medium text-green-600 dark:text-green-400">
                        {c.roas.toFixed(1)}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                    {shippingData.map((entry) => (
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
              {shippingData.map((d) => (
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
                <span className="font-medium">{codCollectionRate}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${codCollectionRate}%` }}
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
        </CardContent>
      </Card>
    </div>
  );
}
