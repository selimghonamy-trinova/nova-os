"use client";

import * as React from "react";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KpiCard } from "@/components/common/kpi-card";
import {
  adsKpis,
  campaignsData,
  adsSpendRevenueData,
  type Campaign,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const days7Labels = adsSpendRevenueData.map((d) => d.date);

function buildCampaignChartData(campaign: Campaign) {
  return campaign.dailySpend.map((spend, i) => ({
    date: days7Labels[i],
    spend,
  }));
}

function roasColor(roas: number) {
  if (roas >= 3) return "text-green-600 dark:text-green-400";
  if (roas >= 1) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdsPage() {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  function toggleRow(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <h1 className="text-2xl font-bold tracking-tight">Ads Performance</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {adsKpis.map((kpi) => (
          <KpiCard
            key={kpi.title}
            title={kpi.title}
            value={kpi.value}
            change={kpi.change}
            trend={kpi.trend}
          />
        ))}
      </div>

      {/* Campaigns Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Spend</TableHead>
                <TableHead className="text-right">Impressions</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="text-right">CTR</TableHead>
                <TableHead className="text-right">Purchases</TableHead>
                <TableHead className="text-right">ROAS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaignsData.map((c) => (
                <React.Fragment key={c.id}>
                  <TableRow
                    className="cursor-pointer"
                    onClick={() => toggleRow(c.id)}
                  >
                    <TableCell className="w-8">
                      {expandedId === c.id ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                    </TableCell>
                    <TableCell className="font-medium max-w-[220px] truncate">
                      {c.name}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === "active" ? "success" : "warning"}>
                        {c.status === "active" ? "Active" : "Paused"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      EGP {c.spend.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.impressions.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.clicks.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.ctr.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right">{c.purchases}</TableCell>
                    <TableCell className={cn("text-right font-medium", roasColor(c.roas))}>
                      {c.roas.toFixed(1)}x
                    </TableCell>
                  </TableRow>

                  {/* Expanded row with inline chart */}
                  {expandedId === c.id && (
                    <TableRow>
                      <TableCell colSpan={9} className="bg-muted/30 p-4">
                        <p className="mb-2 text-sm font-medium text-muted-foreground">
                          Daily Spend — {c.name}
                        </p>
                        <div className="h-40">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={buildCampaignChartData(c)}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: "hsl(var(--popover))",
                                  borderColor: "hsl(var(--border))",
                                  borderRadius: 8,
                                  fontSize: 12,
                                }}
                                formatter={(value: number) => [
                                  `EGP ${value.toLocaleString()}`,
                                  "Spend",
                                ]}
                              />
                              <Area
                                type="monotone"
                                dataKey="spend"
                                stroke="#6366f1"
                                fill="#6366f1"
                                fillOpacity={0.15}
                                strokeWidth={2}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Spend vs Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Spend vs Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={adsSpendRevenueData}>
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
                  formatter={(value: number) => [`EGP ${value.toLocaleString()}`, undefined]}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="adSpend"
                  name="Ad Spend"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="purchaseValue"
                  name="Purchase Value"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
