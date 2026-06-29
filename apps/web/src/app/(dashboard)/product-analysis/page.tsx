"use client";

import * as React from "react";
import { Package, RotateCcw, DollarSign, ShoppingCart, Truck, TrendingUp, Target } from "lucide-react";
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
  const cfg = data?.config ?? {};
  const t = data?.totals ?? {};
  const meta = data?.metaSummary ?? {};

  if (isLoading) return <div className="space-y-6"><Skeleton className="h-8 w-48" />{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-52 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Product Analysis</h1>
          <p className="text-sm text-muted-foreground">{products.length} products · {t.delivered || 0} delivered · {formatCurrency(t.deliveredValue || 0)} revenue</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <MiniKpi icon={DollarSign} label={`Delivered (${t.delivered || 0})`} value={formatCurrency(t.deliveredValue || 0)} color="green" />
        <MiniKpi icon={RotateCcw} label={`Returned (${t.returned || 0})`} value={formatCurrency(t.returnedValue || 0)} color="red" />
        <MiniKpi icon={Truck} label={`In Transit (${t.inTransit || 0})`} value={formatCurrency(t.inTransitValue || 0)} color="blue" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <MiniKpi icon={Target} label="Ad Spend" value={meta.totalSpend > 0 ? formatCurrency(meta.totalSpend) : "—"} />
        <MiniKpi icon={Target} label="Avg CAC" value={meta.avgCac > 0 ? formatCurrency(meta.avgCac) : "—"} color={meta.avgCac > 0 && meta.avgCac < 150 ? "green" : meta.avgCac >= 150 ? "yellow" : undefined} />
        <MiniKpi icon={DollarSign} label="Total Profit" value={formatCurrency(t.profit || 0)} color={(t.profit || 0) >= 0 ? "green" : "red"} />
      </div>

      {/* Shipping & Return Config */}
      {cfg.shippingCharge && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Shipping & Return Cost Model</CardTitle></CardHeader>
          <CardContent className="text-xs grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><p className="text-muted-foreground">We charge customer</p><p className="font-bold text-base">{formatCurrency(cfg.shippingCharge)}</p></div>
            <div><p className="text-muted-foreground">Avg delivery rate</p><p className="font-bold text-base">{formatCurrency(cfg.avgDeliveryRate)}</p></div>
            <div><p className="text-muted-foreground">Shipping margin</p><p className="font-bold text-base text-green-600 dark:text-green-400">{formatCurrency(cfg.shippingCharge - cfg.avgDeliveryRate)}</p><p className="text-muted-foreground">Per successful delivery</p></div>
            <div><p className="text-muted-foreground">Return cost per order</p><p className="font-bold text-base text-red-600 dark:text-red-400">{formatCurrency(cfg.returnCostPerOrder)}</p><p className="text-muted-foreground">Send ({formatCurrency(cfg.avgDeliveryRate)}) + RTO ({formatCurrency(cfg.avgRtoRate)}) + clean ({formatCurrency(cfg.cleaningCost)}) + repack ({formatCurrency(cfg.repackagingCost)})</p></div>
          </CardContent>
        </Card>
      )}

      {/* Product List */}
      {products.length === 0 ? (
        <EmptyState title="No sales data" description="No products sold in this period." />
      ) : (
        <div className="space-y-4">
          {products.map((p: any, idx: number) => (
            <Card key={idx} className="overflow-hidden">
              <div className="flex flex-col lg:flex-row">
                {/* Image */}
                <div className="w-full lg:w-28 h-28 lg:h-auto flex-shrink-0 bg-muted">
                  {p.imageUrl ? <img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover" /> : <div className="h-full w-full flex items-center justify-center"><Package className="h-8 w-8 text-muted-foreground/30" /></div>}
                </div>

                <div className="flex-1 p-4 space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{p.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-[10px]">{p.status}</Badge>
                        <span className="text-xs text-muted-foreground">Stock: {p.totalStock}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">{formatCurrency(p.revenue)}</p>
                      <p className="text-xs text-muted-foreground">{p.totalOrders} orders · {p.unitsSold} units</p>
                    </div>
                  </div>

                  {/* 3-column layout */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Col 1: Sizes */}
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Sizes & Stock</p>
                      <div className="rounded-md border text-xs">
                        <table className="w-full">
                          <thead><tr className="border-b bg-muted/50"><th className="px-2 py-1 text-left">Size</th><th className="px-2 py-1 text-right">Price</th><th className="px-2 py-1 text-right">Stock</th></tr></thead>
                          <tbody>
                            {p.variants.length > 0 ? p.variants.map((v: any, vi: number) => (
                              <tr key={vi} className="border-b last:border-0">
                                <td className="px-2 py-1 font-medium">{v.title}</td>
                                <td className="px-2 py-1 text-right">{formatCurrency(v.price)}</td>
                                <td className={cn("px-2 py-1 text-right font-medium", v.stock === 0 ? "text-red-600" : v.stock <= 10 ? "text-yellow-600" : "text-green-600")}>{v.stock}</td>
                              </tr>
                            )) : <tr><td colSpan={3} className="px-2 py-2 text-center text-muted-foreground">No variants</td></tr>}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Col 2: Unit Economics */}
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Unit Economics</p>
                      <div className="space-y-1 text-xs">
                        <Row label="Shelf Price" value={formatCurrency(p.shelfPrice)} bold />
                        <Row label="Unit Cost (COGS)" value={p.unitCost > 0 ? `(${formatCurrency(p.unitCost)})` : "⚠ Not set"} />
                        <Row label="Packaging" value={p.packagingCost > 0 ? `(${formatCurrency(p.packagingCost)})` : "⚠ Not set"} />
                        <Separator />
                        <Row label="Net Per Unit" value={formatCurrency(p.netPerUnit)} bold color={p.netPerUnit > 0 ? "green" : "red"} />
                        <Row label="Margin" value={`${p.marginPercent.toFixed(1)}%`} color={p.marginPercent > 50 ? "green" : p.marginPercent > 0 ? "yellow" : "red"} />
                        <Separator />
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-2">Shipping</p>
                        <Row label="We charge customer" value={formatCurrency(p.shippingCharge)} />
                        <Row label="Avg delivery rate" value={`(${formatCurrency(p.avgDeliveryRate)})`} />
                        <Row label="Shipping margin" value={formatCurrency(p.shippingMarginPerOrder)} color="green" />
                      </div>
                    </div>

                    {/* Col 3: Delivery & Returns */}
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Delivery & Returns</p>
                      <div className="space-y-1 text-xs">
                        <Row label={`Delivered (${formatCurrency(p.deliveredValue)})`} value={String(p.deliveredCount)} color="green" />
                        <Row label={`Returned (${formatCurrency(p.returnValue)})`} value={String(p.returnCount)} color="red" />
                        {p.inTransitCount > 0 && (
                          <Row label={`In Transit (${formatCurrency(p.inTransitValue)})`} value={String(p.inTransitCount)} color="blue" />
                        )}
                        <Row label="Return Rate" value={`${p.returnRate.toFixed(1)}%`} bold color={p.returnRate > 30 ? "red" : p.returnRate > 15 ? "yellow" : "green"} />
                        <Separator />
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-2">Cost of Returns</p>
                        <Row label="Original send cost" value={`(${formatCurrency(p.returnCosts.originalSendCost)})`} />
                        <Row label="RTO shipping" value={`(${formatCurrency(p.returnCosts.rtoShippingCost)})`} />
                        <Row label="Cleaning" value={`(${formatCurrency(p.returnCosts.cleaning)})`} />
                        <Row label="Repackaging" value={`(${formatCurrency(p.returnCosts.repackaging)})`} />
                        <Row label={`Total (${p.returnCount} returns)`} value={`(${formatCurrency(p.returnTotalCost)})`} bold color="red" />
                        <Separator />
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-2">Meta Ads</p>
                        {p.metaAds.spend > 0 ? (
                          <>
                            <Row label="Ad Spend" value={formatCurrency(p.metaAds.spend)} />
                            <Row label="Impressions" value={p.metaAds.impressions.toLocaleString()} />
                            <Row label="Clicks" value={p.metaAds.clicks.toLocaleString()} />
                            <Row label="Purchases (Meta)" value={String(p.metaAds.purchases)} />
                            <Row label="CAC" value={formatCurrency(p.metaAds.cac)} color={p.metaAds.cac < 150 ? "green" : p.metaAds.cac < 250 ? "yellow" : "red"} bold />
                            <Row label="ROAS" value={`${p.metaAds.roas.toFixed(2)}x`} color={p.metaAds.roas > 3 ? "green" : p.metaAds.roas > 1 ? "yellow" : "red"} bold />
                            {p.metaAds.campaigns?.length > 0 && (
                              <p className="text-[9px] text-muted-foreground mt-1">{p.metaAds.campaigns.length} campaign{p.metaAds.campaigns.length > 1 ? "s" : ""}: {p.metaAds.campaigns.join(", ").slice(0, 80)}</p>
                            )}
                          </>
                        ) : (
                          <p className="text-muted-foreground">No matched campaigns</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actual Profit Bar */}
                  <div className="rounded-lg border p-3 flex items-center justify-between bg-muted/30">
                    <div>
                      <p className="text-xs font-medium">Actual Gross Profit</p>
                      <p className="text-[10px] text-muted-foreground">
                        ({p.deliveredCount} delivered × {formatCurrency(p.shelfPrice)}) + shipping − COGS ({p.deliveredCount} × {formatCurrency(p.totalCogsPer)}) − return costs ({p.returnCount} × {formatCurrency(p.returnCosts.totalPerReturn)})
                        {(p.totalOrders - p.deliveredCount - p.returnCount) > 0 && ` · ${p.totalOrders - p.deliveredCount - p.returnCount} still in transit`}
                      </p>
                    </div>
                    <span className={cn("text-lg font-bold", p.actualGrossProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>
                      {formatCurrency(p.actualGrossProfit)}
                      <span className="text-xs ml-1 font-normal text-muted-foreground">({p.actualMargin.toFixed(1)}%)</span>
                    </span>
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

function Row({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) {
  const c = color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-600 dark:text-red-400" : color === "yellow" ? "text-yellow-600 dark:text-yellow-400" : color === "blue" ? "text-blue-600 dark:text-blue-400" : "";
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn(bold ? "font-semibold" : "", c)}>{value}</span>
    </div>
  );
}

function MiniKpi({ icon: Icon, label, value, color }: { icon: any; label: string; value: string; color?: string }) {
  const c = color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-600 dark:text-red-400" : color === "blue" ? "text-blue-600 dark:text-blue-400" : color === "yellow" ? "text-yellow-600 dark:text-yellow-400" : "";
  return (
    <Card><CardContent className="p-3 flex items-center gap-3">
      <div className="rounded-lg bg-muted p-2"><Icon className="h-4 w-4 text-muted-foreground" /></div>
      <div><p className="text-[10px] text-muted-foreground">{label}</p><p className={cn("text-sm font-bold", c)}>{value}</p></div>
    </CardContent></Card>
  );
}
