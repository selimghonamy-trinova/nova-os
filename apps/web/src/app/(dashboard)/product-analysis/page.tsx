"use client";

import * as React from "react";
import { format } from "date-fns";
import { Package, TrendingUp, TrendingDown, RotateCcw, DollarSign, ShoppingCart, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { EmptyState } from "@/components/common/empty-state";
import { cn, formatCurrency } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";

export default function ProductAnalysisPage() {
  const [dateRange, setDateRange] = React.useState({
    from: new Date("2026-06-01").toISOString(),
    to: new Date().toISOString(),
  });

  const params = { from: dateRange.from.slice(0, 10), to: dateRange.to.slice(0, 10) };

  const { data, isLoading } = useQuery({
    queryKey: ["product-analysis", params],
    queryFn: () => apiClient<any>("/api/product-analysis", { params }),
    refetchInterval: 30_000,
  });

  const products: any[] = data?.data ?? [];

  // Totals
  const totalRevenue = products.reduce((s, p) => s + p.revenue, 0);
  const totalUnits = products.reduce((s, p) => s + p.unitsSold, 0);
  const totalOrders = products.reduce((s, p) => s + p.totalOrders, 0);
  const totalReturns = products.reduce((s, p) => s + p.returnCount, 0);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center"><Skeleton className="h-8 w-48" /><Skeleton className="h-10 w-64" /></div>
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48 w-full" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Product Analysis</h1>
          <p className="text-sm text-muted-foreground">{products.length} products · {totalUnits} units sold · {formatCurrency(totalRevenue)} revenue</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniKpi label="Products Sold" value={String(products.length)} icon={Package} />
        <MiniKpi label="Total Revenue" value={formatCurrency(totalRevenue)} icon={DollarSign} />
        <MiniKpi label="Units Sold" value={String(totalUnits)} icon={ShoppingCart} />
        <MiniKpi label="Return Rate" value={totalUnits > 0 ? `${((totalReturns / totalUnits) * 100).toFixed(1)}%` : "0%"} icon={RotateCcw} color={totalReturns / Math.max(totalUnits, 1) > 0.3 ? "red" : "green"} />
      </div>

      {/* Product Cards */}
      {products.length === 0 ? (
        <EmptyState title="No product sales" description="No products were sold in this period." />
      ) : (
        <div className="space-y-4">
          {products.map((p: any, idx: number) => (
            <Card key={idx} className="overflow-hidden">
              <div className="flex flex-col lg:flex-row">
                {/* Image */}
                <div className="w-full lg:w-32 h-32 lg:h-auto flex-shrink-0 bg-muted">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center"><Package className="h-10 w-10 text-muted-foreground/30" /></div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 p-4 space-y-3">
                  {/* Title + badges */}
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-sm">{p.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-[10px]">{p.status}</Badge>
                        {p.vendor && <span className="text-xs text-muted-foreground">{p.vendor}</span>}
                        <span className="text-xs text-muted-foreground">Stock: {p.totalStock}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">{formatCurrency(p.revenue)}</p>
                      <p className="text-xs text-muted-foreground">{p.unitsSold} units · {p.totalOrders} orders</p>
                    </div>
                  </div>

                  {/* Two columns: Sizes + Financial */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Sizes & Stock */}
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Sizes & Stock</p>
                      <div className="rounded-md border text-xs">
                        <table className="w-full">
                          <thead><tr className="border-b bg-muted/50"><th className="px-2 py-1 text-left font-medium">Size</th><th className="px-2 py-1 text-left font-medium">SKU</th><th className="px-2 py-1 text-right font-medium">Price</th><th className="px-2 py-1 text-right font-medium">Stock</th></tr></thead>
                          <tbody>
                            {p.variants.length > 0 ? p.variants.map((v: any, vi: number) => (
                              <tr key={vi} className="border-b last:border-0">
                                <td className="px-2 py-1 font-medium">{v.title}</td>
                                <td className="px-2 py-1 text-muted-foreground font-mono">{v.sku || "—"}</td>
                                <td className="px-2 py-1 text-right">{formatCurrency(v.price)}</td>
                                <td className={cn("px-2 py-1 text-right font-medium", v.stock === 0 ? "text-red-600" : v.stock <= 10 ? "text-yellow-600" : "text-green-600")}>{v.stock}</td>
                              </tr>
                            )) : (
                              <tr><td colSpan={4} className="px-2 py-2 text-center text-muted-foreground">No variant data</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Financial Breakdown */}
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Financial Per Unit</p>
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between"><span className="text-muted-foreground">Shelf Price</span><span className="font-medium">{formatCurrency(p.shelfPrice)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Unit Cost (COGS)</span><span>{p.unitCost > 0 ? `(${formatCurrency(p.unitCost)})` : "⚠ Not set"}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Packaging</span><span>{p.packagingCost > 0 ? `(${formatCurrency(p.packagingCost)})` : "⚠ Not set"}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Shipping (COGS)</span><span>{p.shippingCostCogs > 0 ? `(${formatCurrency(p.shippingCostCogs)})` : "—"}</span></div>
                        <Separator />
                        <div className="flex justify-between font-medium"><span>Net Per Unit</span><span className={p.netPerUnit > 0 ? "text-green-600 dark:text-green-400" : "text-red-600"}>{formatCurrency(p.netPerUnit)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Margin</span><span className={p.marginPercent > 50 ? "text-green-600" : p.marginPercent > 0 ? "text-yellow-600" : "text-red-600"}>{p.marginPercent.toFixed(1)}%</span></div>
                        <Separator />
                        <div className="flex justify-between font-medium"><span>Total Profit ({p.unitsSold} units)</span><span className={p.totalProfit > 0 ? "text-green-600 dark:text-green-400" : "text-red-600"}>{formatCurrency(p.totalProfit)}</span></div>
                      </div>

                      {/* Return rate */}
                      <div className="mt-2 rounded-md border p-2 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground flex items-center gap-1"><RotateCcw className="h-3 w-3" />Returns</span>
                        <div className="text-right">
                          <span className={cn("text-xs font-bold", p.returnRate > 30 ? "text-red-600" : p.returnRate > 15 ? "text-yellow-600" : "text-green-600")}>{p.returnRate.toFixed(1)}%</span>
                          <span className="text-[10px] text-muted-foreground ml-1">({p.returnCount} returned)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function MiniKpi({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color?: string }) {
  const textColor = color === "red" ? "text-red-600 dark:text-red-400" : color === "green" ? "text-green-600 dark:text-green-400" : "";
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="rounded-lg bg-muted p-2"><Icon className="h-4 w-4 text-muted-foreground" /></div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn("text-lg font-bold", textColor)}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
