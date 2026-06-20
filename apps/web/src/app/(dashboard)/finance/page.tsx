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
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { cn, formatCurrency } from "@/lib/utils";
import { netProfitTrendData } from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// P&L data
// ---------------------------------------------------------------------------

const plSections = [
  {
    title: "Revenue",
    items: [
      { label: "Gross Sales", amount: 127450, indent: true },
      { label: "Discounts", amount: -8300, indent: true },
      { label: "Returns & Refunds", amount: -4200, indent: true },
    ],
    total: { label: "Net Revenue", amount: 114950 },
  },
  {
    title: "Cost of Goods",
    items: [
      { label: "Product Costs (COGS)", amount: -38500, indent: true },
      { label: "Packaging Materials", amount: -3200, indent: true },
      { label: "Shipping (Bosta)", amount: -12400, indent: true },
    ],
    total: { label: "Gross Profit", amount: 60850, percentage: 52.9 },
  },
  {
    title: "Marketing & Advertising",
    items: [
      { label: "Meta Ad Spend", amount: -18500, indent: true },
      { label: "Photo/Video Shoots", amount: -3500, indent: true },
      { label: "Content Creation", amount: -2000, indent: true },
      { label: "PR & Influencers", amount: -1500, indent: true },
    ],
    total: { label: "Total Marketing", amount: -25500 },
  },
  {
    title: "Operating Expenses",
    items: [
      { label: "Salaries & Payroll", amount: -28000, indent: true },
      { label: "Software Subscriptions", amount: -3600, indent: true },
      { label: "Other", amount: -1200, indent: true },
    ],
    total: { label: "Total Operating", amount: -32800 },
  },
];

const netProfit = { label: "Net Profit", amount: 2550, percentage: 2.2 };

function formatPL(amount: number): string {
  if (amount < 0) {
    return `(${formatCurrency(Math.abs(amount))})`;
  }
  return formatCurrency(amount);
}

function exportCSV() {
  const rows: string[] = ["Category,Item,Amount"];
  for (const section of plSections) {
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
// Component
// ---------------------------------------------------------------------------

export default function FinancePLPage() {
  const [dateRange, setDateRange] = React.useState({
    from: subDays(new Date(), 29).toISOString(),
    to: new Date().toISOString(),
  });

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <DateRangePicker
          from={dateRange.from}
          to={dateRange.to}
          onChange={setDateRange}
        />
        <Button variant="outline" size="sm" onClick={exportCSV}>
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
                      ({section.total.percentage}%)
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
                ({netProfit.percentage}%)
              </span>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Net Profit Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Net Profit Trend (7 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={netProfitTrendData}>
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
                  formatter={(value: number) => [formatCurrency(value), "Net Profit"]}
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
    </div>
  );
}
