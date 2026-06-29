"use client";

import * as React from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { XCircle, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { cn, formatCurrency } from "@/lib/utils";
import { usePnl } from "@/lib/hooks/use-finance";

function f(n: number) { return formatCurrency(n); }
function neg(n: number) { return n > 0 ? `(${f(n)})` : "—"; }
function pct(n: number, d: number) { return d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%"; }

export default function FinancePLPage() {
  const [dateRange, setDateRange] = React.useState({
    from: new Date("2026-06-01").toISOString(),
    to: new Date().toISOString(),
  });

  const { data: d, isLoading, isError, error } = usePnl({
    from: dateRange.from.slice(0, 10),
    to: dateRange.to.slice(0, 10),
  });

  const chartData = React.useMemo(() => {
    if (!d?.daily) return [];
    return d.daily.map((x: any) => ({ date: new Date(x.date).toLocaleDateString("en-EG", { month: "short", day: "numeric" }), revenue: Number(x.revenue) || 0 }));
  }, [d]);

  if (isLoading) return <div className="space-y-6"><Skeleton className="h-10 w-64" /><Card><CardContent className="p-6">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-8 w-full mb-2" />)}</CardContent></Card></div>;

  if (isError) return <div className="space-y-6"><DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} /><div className="flex flex-col items-center py-16"><XCircle className="h-10 w-10 text-red-500 mb-4" /><p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : "Failed"}</p></div></div>;

  if (!d) return null;

  const s = d.shopify, b = d.bosta, r = d.revenue, c = d.cogs, ins = d.insights, dl = d.deliveryOutcomes;
  const successfulOrders = dl?.successfulOrders ?? b.delivered;
  const failedOrders = dl?.returnedOrders ?? (b.returned + b.cancelled);
  const activeOrders = dl?.activeOrders ?? (b.inTransit + b.pending + (b.pickedUp || 0));
  const hasFlags = s.totalOrders > 0 && b.sendOrders > 0 && Math.abs(s.fulfilledOrders - b.sendOrders) > 5;
  const returnRate = dl?.returnRate ?? 0;
  const lostRevenue = dl?.lostRevenue ?? 0;
  const actualRevenue = dl?.successfulValue ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Statement</h1>
          <p className="text-sm text-muted-foreground">Accurate P&L from Shopify + Bosta combined</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
      </div>

      {/* ═══ SECTION 1: Data Sources ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-500" />Shopify — Orders Made</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <div className="flex justify-between font-medium"><span>Total Orders Created</span><span>{s.totalOrders}</span></div>
            <Separator />
            <div className="flex justify-between"><span className="text-muted-foreground">Paid (COD confirmed)</span><span className="text-green-600 dark:text-green-400">{s.paidOrders}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Payment Pending</span><span className="text-yellow-600 dark:text-yellow-400">{s.pendingOrders}</span></div>
            <Separator />
            <div className="flex justify-between"><span className="text-muted-foreground">Fulfilled (shipped)</span><span>{s.fulfilledOrders}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Not Yet Fulfilled</span><span>{s.unfulfilledOrders}</span></div>
            <Separator />
            <div className="flex justify-between"><span className="text-muted-foreground">Refunded Orders</span><span className="text-red-600">{s.refundCount}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Refund Amount</span><span className="text-red-600">{f(s.refunds)}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-orange-500" />Bosta — Delivery Results</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <div className="flex justify-between font-medium"><span>Total Shipments</span><span>{b.totalShipments}</span></div>
            <Separator />
            <div className="flex justify-between"><span className="text-muted-foreground">Send Orders (delivery)</span><span>{b.sendOrders}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Return to Origin (RTO)</span><span>{b.rto}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Customer Return Pickup</span><span>{b.customerReturns}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Exchanges</span><span>{b.exchanges}</span></div>
            <Separator />
            <div className="flex justify-between"><span className="text-green-600 dark:text-green-400 font-medium">Delivered Successfully</span><span className="text-green-600 dark:text-green-400 font-bold">{successfulOrders}</span></div>
            <div className="flex justify-between"><span className="text-red-600 dark:text-red-400 font-medium">Returned / Failed</span><span className="text-red-600 dark:text-red-400 font-bold">{failedOrders}</span></div>
            <div className="flex justify-between"><span className="text-blue-600 font-medium">Still Active (in transit)</span><span className="text-blue-600 font-bold">{activeOrders}</span></div>
          </CardContent>
        </Card>
      </div>

      {/* Flags */}
      {hasFlags && (
        <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">Data Mismatch Detected</p>
            <p className="text-muted-foreground">Shopify shows {s.fulfilledOrders} fulfilled orders but Bosta has {b.sendOrders} send shipments. Difference of {Math.abs(s.fulfilledOrders - b.sendOrders)} — some orders may not have been sent to Bosta.</p>
          </div>
        </div>
      )}

      {/* ═══ SECTION 2: P&L Statement ═══ */}
      <Card>
        <CardHeader><CardTitle>Profit & Loss Statement</CardTitle></CardHeader>
        <CardContent>
          {/* REVENUE */}
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Revenue (Source: Shopify)</p>
          <Row label={`Gross Sales — ${s.totalOrders} orders placed`} value={f(r.grossSales)} />
          <Row label="Less: Discounts given" value={neg(r.discounts)} muted />
          <Row label="Less: Refunds issued" value={neg(r.refunds)} muted />
          <TotalRow label="Net Product Sales" value={f(r.netSales)} />
          <Row label="Plus: Shipping charged to customers" value={f(r.shippingCharged)} />
          <TotalRow label="TOTAL REVENUE" value={f(r.totalRevenue)} bold />

          <Separator className="my-4" />

          {/* DELIVERY OUTCOMES */}
          {dl && dl.totalShipped > 0 && (
            <>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Delivery Outcomes (Source: Bosta)</p>
              <p className="text-xs text-muted-foreground ps-4 mb-2">Of the {s.totalOrders} Shopify orders, {dl.totalShipped} were shipped via Bosta{dl.notShipped > 0 ? ` (${dl.notShipped} not yet shipped)` : ""}.</p>
              <Row label={`Successfully Delivered — ${dl.successfulOrders} orders`} value={f(dl.successfulValue)} />
              <Row label={`Returned / Failed — ${dl.returnedOrders} orders (${(returnRate * 100).toFixed(1)}% return rate)`} value={`(${f(lostRevenue)}) lost`} muted />
              {dl.activeOrders > 0 && <Row label={`Still in Transit — ${dl.activeOrders} orders`} value={f(dl.activeValue)} muted />}
              <TotalRow label="ACTUAL COLLECTED REVENUE" value={f(actualRevenue)} bold className="text-green-600 dark:text-green-400" />
              <p className="text-xs text-muted-foreground ps-4 mt-1 mb-1">This is the real money coming in — orders delivered and accepted by customers. Revenue from returned orders ({f(lostRevenue)}) is not collected.</p>
              <Separator className="my-4" />
            </>
          )}

          {/* COGS */}
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Cost of Goods Sold</p>
          <Row label="Product unit cost (COGS)" value={c.productCost > 0 ? neg(c.productCost) : "⚠ Not set — add in Inventory"} muted />
          <Row label="Packaging cost per unit" value={c.packagingCost > 0 ? neg(c.packagingCost) : "⚠ Not set"} muted />

          <p className="text-xs font-medium text-muted-foreground mt-3 mb-1 ps-4">Bosta Shipping Costs — {b.totalShipments} shipments in period:</p>
          <SmallRow label={`Delivery shipping (${b.sendOrders} send orders)`} value={neg(b.shippingCost.delivery)} />
          <SmallRow label={`Return to Origin (${b.rto} RTOs)`} value={neg(b.shippingCost.rto)} />
          <SmallRow label={`Exchanges (${b.exchanges} exchange shipments)`} value={neg(b.shippingCost.exchange)} />
          <SmallRow label={`Customer Return Pickup (${b.customerReturns})`} value={neg(b.shippingCost.customerReturn)} />
          <TotalRow label="Total Shipping Paid to Bosta" value={`(${f(c.bostaShipping)})`} className="text-red-600 dark:text-red-400" />
          {c.returnCleanup > 0 && (
            <>
              <p className="text-xs font-medium text-muted-foreground mt-2 mb-1 ps-4">Return Processing Costs ({dl?.returnedOrders || 0} returned orders):</p>
              <SmallRow label={`Cleaning @ ${f(c.cleaningPerUnit || 12)}/unit`} value={`(${f((dl?.returnedOrders || 0) * (c.cleaningPerUnit || 12))})`} />
              <SmallRow label={`Repackaging @ ${f(c.repackagingPerUnit || 5)}/unit`} value={`(${f((dl?.returnedOrders || 0) * (c.repackagingPerUnit || 5))})`} />
              <TotalRow label="Total Return Processing" value={`(${f(c.returnCleanup)})`} className="text-red-600 dark:text-red-400" />
            </>
          )}

          <TotalRow label="TOTAL COGS" value={`(${f(c.total)})`} />

          <div className="flex items-center justify-between py-3 mt-2 border-t-2 mb-2">
            <div>
              <span className="text-base font-bold">GROSS PROFIT (on all orders)</span>
              <p className="text-xs text-muted-foreground">Based on total Shopify revenue</p>
            </div>
            <span className="flex items-center gap-2">
              <span className={cn("text-lg font-bold tabular-nums", d.grossProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>{f(d.grossProfit)}</span>
              <Badge variant="outline" className="text-xs">{pct(d.grossProfit, r.totalRevenue)}</Badge>
            </span>
          </div>
          {dl && actualRevenue > 0 && (
            <div className="flex items-center justify-between py-3 border-t-2 border-b-2 mb-4 bg-green-500/5 px-3 rounded-md">
              <div>
                <span className="text-base font-bold">ACTUAL GROSS PROFIT (delivered only)</span>
                <p className="text-xs text-muted-foreground">Revenue from {dl.successfulOrders} delivered orders minus all costs</p>
              </div>
              <span className="flex items-center gap-2">
                <span className={cn("text-lg font-bold tabular-nums", (actualRevenue - c.total) >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>{f(actualRevenue - c.total)}</span>
                <Badge variant="outline" className="text-xs">{pct(actualRevenue - c.total, actualRevenue)}</Badge>
              </span>
            </div>
          )}

          {/* MONTHLY EXPENSES — shown as reference, not deducted from daily */}
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Monthly Operating Expenses (Reference)</p>
          <p className="text-xs text-muted-foreground ps-4 mb-2">These are fixed monthly costs — shown for reference but calculated at month-end, not per date range.</p>
          <Row label="Salaries & Payroll" value={d.operating.salaries > 0 ? neg(d.operating.salaries) : "—"} muted />
          <Row label={`Meta Ads (${d.marketing.metaPurchases || 0} purchases, CAC ${d.marketing.metaCac > 0 ? f(d.marketing.metaCac) : '—'})`} value={d.marketing.adSpend > 0 ? neg(d.marketing.adSpend) : "—"} muted />
          <Row label="Other Marketing" value={d.marketing.expenses > 0 ? neg(d.marketing.expenses) : "—"} muted />
          <Row label="Subscriptions & Other" value={(d.operating.subscriptions + d.operating.other) > 0 ? neg(d.operating.subscriptions + d.operating.other) : "—"} muted />

          <div className="flex items-center justify-between py-3 mt-4 border-t-2 bg-muted/30 px-4 rounded-lg">
            <div>
              <span className="text-base font-bold">NET PROFIT (all orders)</span>
              <p className="text-xs text-muted-foreground">Before accounting for returns — assumes all orders are collected</p>
            </div>
            <span className="flex items-center gap-2">
              <span className={cn("text-xl font-bold tabular-nums", d.netProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>{f(d.netProfit)}</span>
              <Badge variant="outline" className="text-xs">{pct(d.netProfit, r.totalRevenue)}</Badge>
            </span>
          </div>
          {dl && ins?.actualProfit !== undefined && (
            <div className="flex items-center justify-between py-3 mt-2 border-t-2 bg-green-500/5 px-4 rounded-lg border-green-500/30">
              <div>
                <span className="text-base font-bold">ACTUAL NET PROFIT (delivered only)</span>
                <p className="text-xs text-muted-foreground">Real profit from {dl.successfulOrders} delivered orders — {f(lostRevenue)} revenue lost from {dl.returnedOrders} returns</p>
              </div>
              <span className="flex items-center gap-2">
                <span className={cn("text-xl font-bold tabular-nums", ins.actualProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>{f(ins.actualProfit)}</span>
                <Badge variant="outline" className="text-xs">{pct(ins.actualProfit, actualRevenue)}</Badge>
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shipping Model */}
      {d.shippingModel && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Shipping Revenue Model</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">We Charge</p>
                <p className="text-lg font-bold">{f(d.shippingModel.chargedToCustomer)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Avg Delivery Rate</p>
                <p className="text-lg font-bold">{f(d.shippingModel.avgDeliveryRate)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Margin/Delivery</p>
                <p className="text-lg font-bold text-green-600 dark:text-green-400">{f(d.shippingModel.margin)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Avg RTO Rate</p>
                <p className="text-lg font-bold">{f(d.shippingModel.avgRtoRate)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Total Return Cost</p>
                <p className="text-lg font-bold text-red-600 dark:text-red-400">{f(d.shippingModel.totalReturnCostPerOrder)}</p>
                <p className="text-[10px] text-muted-foreground">Send + RTO + clean ({f(d.shippingModel.cleaningCost)}) + repack ({f(d.shippingModel.repackagingCost)})</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ SECTION 3: Order Journey ═══ */}
      <Card>
        <CardHeader><CardTitle className="text-base">Order Journey — From Shopify to Customer</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Step num={1} title="Orders Placed on Shopify" value={s.totalOrders} desc={`${s.fulfilledOrders} fulfilled, ${s.unfulfilledOrders} unfulfilled`} color="blue" />
            <Step num={2} title="Sent via Bosta" value={b.sendOrders} desc={`${b.sendOrders} of ${s.totalOrders} orders were shipped (${pct(b.sendOrders, s.totalOrders)})`} color="orange" />
            <Step num={3} title="Delivered to Customer" value={successfulOrders} desc={`${pct(successfulOrders, b.sendOrders)} delivery success rate`} color="green" />
            <Step num={4} title="Failed / Returned" value={failedOrders} desc={`${b.returned} returned + ${b.cancelled} cancelled = ${pct(failedOrders, b.totalShipments)} fail rate`} color="red" />
            <Step num={5} title="Still In Progress" value={activeOrders} desc={`${b.inTransit} in transit, ${b.pending} pending, ${b.pickedUp || 0} picked up`} color="blue" />
          </div>
        </CardContent>
      </Card>

      {/* ═══ SECTION 4: Key Metrics ═══ */}
      <Card>
        <CardHeader><CardTitle className="text-base">Key Financial Metrics</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard label="Avg Order Value" value={f(ins.avgOrderValue)} sub={`${s.totalOrders} orders`} />
            <MetricCard label="Delivery Success" value={pct(successfulOrders, b.sendOrders)} sub={`${successfulOrders} of ${b.sendOrders}`} color={successfulOrders / Math.max(b.sendOrders, 1) > 0.7 ? "green" : "red"} />
            <MetricCard label="Shipping Profit/Loss" value={f(r.shippingCharged - c.bostaShipping)} sub={`Charged ${f(r.shippingCharged)} — Paid ${f(c.bostaShipping)}`} color={(r.shippingCharged - c.bostaShipping) >= 0 ? "green" : "red"} />
            <MetricCard label="Cost Per Delivery" value={f(ins.costPerSuccessfulDelivery)} sub="Bosta total ÷ delivered" />
            <MetricCard label="Wasted on Returns" value={f(c.bostaReturns)} sub="RTO + Exchange + Return" color="red" />
            <MetricCard label="Avg Shipping / Order" value={f(ins.avgShippingPerOrder)} sub="Total Bosta ÷ orders" />
            <MetricCard label="COD Outstanding" value={f(b.cod.outstanding)} sub={`Expected ${f(b.cod.expected)}`} color="yellow" />
            <MetricCard label="Gross Margin" value={pct(d.grossProfit, r.totalRevenue)} sub={`${f(d.grossProfit)} profit`} color={d.grossMargin > 0.5 ? "green" : "red"} />
          </div>
        </CardContent>
      </Card>

      {/* ═══ Revenue Chart ═══ */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Daily Revenue</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "0.5rem" }} formatter={(v: number) => [f(v), "Revenue"]} />
                  <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} /></linearGradient></defs>
                  <Area type="monotone" dataKey="revenue" stroke="#22c55e" fill="url(#rg)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between py-1.5 ps-4">
      <span className={cn("text-sm", muted ? "text-muted-foreground" : "")}>{label}</span>
      <span className={cn("text-sm tabular-nums", muted ? "text-muted-foreground" : "")}>{value}</span>
    </div>
  );
}

function SmallRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1 ps-8">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs tabular-nums">{value}</span>
    </div>
  );
}

function TotalRow({ label, value, bold, className }: { label: string; value: string; bold?: boolean; className?: string }) {
  return (
    <div className={cn("flex justify-between py-1.5 ps-4 border-t mt-1", className)}>
      <span className={cn("text-sm", bold ? "font-bold" : "font-medium")}>{label}</span>
      <span className={cn("text-sm tabular-nums", bold ? "font-bold" : "font-semibold")}>{value}</span>
    </div>
  );
}

function Step({ num, title, value, desc, color }: { num: number; title: string; value: number; desc: string; color: string }) {
  const colors: Record<string, string> = { blue: "bg-blue-500", green: "bg-green-500", red: "bg-red-500", orange: "bg-orange-500" };
  return (
    <div className="flex items-start gap-3">
      <div className={cn("h-7 w-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0", colors[color])}>{num}</div>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{title}</span>
          <span className="text-sm font-bold">{value}</span>
        </div>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}

function MetricCard({ label, value, sub, color }: { label: string; value: string; sub: string; color?: string }) {
  const textColor = color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-600 dark:text-red-400" : color === "yellow" ? "text-yellow-600 dark:text-yellow-400" : "";
  return (
    <div className="rounded-lg border p-3 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-lg font-bold", textColor)}>{value}</p>
      <p className="text-[10px] text-muted-foreground">{sub}</p>
    </div>
  );
}
