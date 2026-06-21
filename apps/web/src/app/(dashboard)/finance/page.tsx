"use client";

import * as React from "react";
import { subDays } from "date-fns";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Download, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { cn, formatCurrency } from "@/lib/utils";
import { usePnl } from "@/lib/hooks/use-finance";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatPL(amount: number): string {
  if (amount < 0) {
    return `(${formatCurrency(Math.abs(amount))})`;
  }
  return formatCurrency(amount);
}

function formatChartDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-EG", {
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Build P&L sections from API response
// ---------------------------------------------------------------------------

function buildPlSections(data: any) {
  const revenue = data.revenue ?? {};
  const cogs = data.cogs ?? {};
  const marketing = data.marketing ?? {};
  const operating = data.operating ?? {};

  return {
    sections: [
      {
        title: "Revenue",
        items: [
          { label: "Gross Sales", amount: Number(revenue.grossSales) || 0, indent: true },
          { label: "Discounts", amount: -(Number(revenue.discounts) || 0), indent: true },
          { label: "Returns & Refunds", amount: -(Number(revenue.returns) || 0), indent: true },
          { label: "Shipping Charged", amount: Number(revenue.shippingCharged) || 0, indent: true },
        ],
        total: { label: "Net Revenue", amount: Number(revenue.netRevenue) || 0 },
      },
      {
        title: "Cost of Goods",
        items: [
          { label: "Product Costs (COGS)", amount: -(Number(cogs.productCost) || 0), indent: true },
          { label: "Packaging Materials", amount: -(Number(cogs.packaging) || 0), indent: true },
          { label: `Bosta Shipping — Delivery (${cogs.deliveredShipments || 0} shipments)`, amount: -(Number(cogs.shippingDelivery) || 0), indent: true },
          { label: `Bosta Shipping — Returns/Exchange (${cogs.returnedShipments || 0} shipments)`, amount: -(Number(cogs.shippingReturns) || 0), indent: true },
        ],
        total: {
          label: "Gross Profit",
          amount: Number(data.grossProfit) || 0,
          percentage: Number(data.grossMargin) * 100 || 0,
        },
      },
      {
        title: "Marketing & Advertising",
        items: [
          { label: "Ad Spend", amount: -(Number(marketing.adSpend) || 0), indent: true },
          { label: "Photo/Video Shoots", amount: -(Number(marketing.photoShoot) || 0), indent: true },
          { label: "Content Creation", amount: -(Number(marketing.contentCreation) || 0), indent: true },
          { label: "PR & Influencers", amount: -(Number(marketing.prInfluencer) || 0), indent: true },
        ],
        total: { label: "Total Marketing", amount: -(Number(marketing.total) || 0) },
      },
      {
        title: "Operating Expenses",
        items: [
          { label: "Salaries & Payroll", amount: -(Number(operating.salaries) || 0), indent: true },
          { label: "Software Subscriptions", amount: -(Number(operating.subscriptions) || 0), indent: true },
          { label: "Other", amount: -(Number(operating.other) || 0), indent: true },
        ],
        total: { label: "Total Operating", amount: -(Number(operating.total) || 0) },
      },
    ],
    netProfit: {
      label: "Net Profit",
      amount: Number(data.netProfit) || 0,
      percentage: Number(data.netMargin) * 100 || 0,
    },
  };
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

function exportCSV(sections: any[], netProfit: any) {
  const rows: string[] = ["Category,Item,Amount"];
  for (const section of sections) {
    for (const item of section.items) {
      rows.push(`"${section.title}","${item.label}",${item.amount}`);
    }
    rows.push(`"${section.title}","${section.total.label}",${section.total.amount}`);
  }
  rows.push(`"Summary","${netProfit.label}",${netProfit.amount}`);
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "pnl-statement.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function FinanceLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-9 w-28" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function FinancePLPage() {
  const [dateRange, setDateRange] = React.useState({
    from: subDays(new Date(), 29).toISOString(),
    to: new Date().toISOString(),
  });

  const { data, isLoading, isError, error } = usePnl({
    from: dateRange.from,
    to: dateRange.to,
  });

  // Build P&L from API data
  const pl = React.useMemo(() => {
    if (!data) return null;
    return buildPlSections(data);
  }, [data]);

  // Build chart data from daily array
  const chartData = React.useMemo(() => {
    if (!data?.daily || !Array.isArray(data.daily)) return [];
    return data.daily.map((d: any) => ({
      date: formatChartDate(d.date),
      profit: Number(d.revenue) || 0,
    }));
  }, [data]);

  if (isLoading) {
    return <FinanceLoadingSkeleton />;
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <DateRangePicker
            from={dateRange.from}
            to={dateRange.to}
            onChange={setDateRange}
          />
        </div>
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="rounded-full bg-red-500/10 p-5 mb-4">
            <XCircle className="h-10 w-10 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold">Failed to load financial data</h3>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-sm leading-relaxed">
            {error instanceof Error ? error.message : "An unexpected error occurred. Please try again."}
          </p>
        </div>
      </div>
    );
  }

  if (!pl) {
    return <FinanceLoadingSkeleton />;
  }

  const { sections: plSections, netProfit } = pl;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <DateRangePicker
          from={dateRange.from}
          to={dateRange.to}
          onChange={setDateRange}
        />
        <Button variant="outline" size="sm" onClick={() => exportCSV(plSections, netProfit)}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* P&L Statement */}
      <Card>
        <CardHeader>
          <CardTitle>Profit & Loss Statement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {plSections.map((section) => (
            <div key={section.title} className="mb-4">
              {/* Section header */}
              <div className="flex items-center justify-between py-2">
                <span className="text-sm font-semibold text-foreground">
                  {section.title}
                </span>
              </div>

              {/* Line items */}
              {section.items.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between py-1.5 ps-6"
                >
                  <span className="text-sm text-muted-foreground">
                    {item.amount < 0 ? "- " : ""}
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      "text-sm tabular-nums",
                      item.amount < 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    )}
                  >
                    {formatPL(item.amount)}
                  </span>
                </div>
              ))}

              {/* Section total */}
              <div className="flex items-center justify-between py-2 ps-6 mt-1 border-t">
                <span className="text-sm font-semibold">
                  = {section.total.label}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      section.total.amount >= 0
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {formatPL(section.total.amount)}
                  </span>
                  {"percentage" in section.total && section.total.percentage !== undefined && (
                    <span className="text-xs text-muted-foreground">
                      ({section.total.percentage.toFixed(1)}%)
                    </span>
                  )}
                </span>
              </div>
            </div>
          ))}

          {/* Net Profit */}
          <div className="flex items-center justify-between py-3 mt-2 border-t-2">
            <span className="text-base font-bold">= {netProfit.label}</span>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "text-lg font-bold tabular-nums",
                  netProfit.amount >= 0
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                )}
              >
                {formatPL(netProfit.amount)}
              </span>
              <span className="text-sm text-muted-foreground">
                ({netProfit.percentage.toFixed(1)}%)
              </span>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Revenue Trend Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    className="text-xs"
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    className="text-xs"
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}K`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                      color: "hsl(var(--foreground))",
                    }}
                    formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                  />
                  <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                  <defs>
                    <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="profit"
                    stroke="#22c55e"
                    fill="url(#profitGradient)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
