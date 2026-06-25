"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Truck, Package, Clock, RotateCcw, CheckCircle2, ExternalLink, ShoppingCart, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRangePicker } from "@/components/common/date-range-picker";
import { EmptyState } from "@/components/common/empty-state";
import { cn, formatCurrency, formatRelativeDate, formatNovaOsId } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";

const SHOPIFY = "https://admin.shopify.com/store/wcky1m-jx";
const BOSTA = "https://business.bosta.co/deliveries";

export default function OrderOpsPage() {
  const router = useRouter();
  const [tab, setTab] = React.useState("overview");
  const [dateRange, setDateRange] = React.useState({ from: new Date("2026-06-01").toISOString(), to: new Date().toISOString() });

  const params = { from: dateRange.from.slice(0, 10), to: dateRange.to.slice(0, 10) };
  const { data, isLoading } = useQuery({
    queryKey: ["order-operations", params],
    queryFn: () => apiClient<any>("/api/order-operations", { params }),
    refetchInterval: 15_000,
  });

  if (isLoading) return <div className="space-y-6"><Skeleton className="h-8 w-48" /><div className="grid grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div></div>;

  const s = data?.summary ?? {};
  const f = data?.flagged ?? {};
  const dailyOrders: any[] = data?.dailyOrders ?? [];
  const dailyShipments: any[] = data?.dailyShipments ?? [];
  const awaitingPickup: any[] = data?.awaitingPickup ?? [];
  const inTransit: any[] = data?.inTransit ?? [];
  const delivered: any[] = data?.delivered ?? [];
  const pendingReturns: any[] = data?.pendingReturns ?? [];
  const noShipment: any[] = f.noShipment ?? [];
  const stuckPickup: any[] = f.stuckPickup ?? [];
  const awaitingAction: any[] = f.awaitingAction ?? [];
  const lateTransit: any[] = f.lateTransit ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Order Operations</h1>
          <p className="text-sm text-muted-foreground">Order lifecycle from Shopify to Bosta delivery</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
      </div>

      {/* KPIs — only useful numbers */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Delivered" count={s.deliveredCount} value={s.deliveredValue} color="green" icon={CheckCircle2} />
        <StatCard label="In Transit" count={s.inTransitCount} value={s.inTransitValue} color="blue" icon={Truck} />
        <StatCard label="Awaiting Pickup" count={s.awaitingPickupCount} value={s.awaitingPickupValue} color="yellow" icon={Package} />
        <StatCard label="Flagged Issues" count={s.flaggedCount} color={s.flaggedCount > 0 ? "red" : "green"} icon={AlertTriangle} desc={s.flaggedCount > 0 ? `${s.stuckPickupCount} stuck, ${s.awaitingActionCount} action needed, ${s.lateTransitCount} late` : "All clear"} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">Daily Overview</TabsTrigger>
          <TabsTrigger value="awaiting-pickup" className="gap-1">Awaiting Pickup <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{s.awaitingPickupCount || 0}</Badge></TabsTrigger>
          <TabsTrigger value="in-transit" className="gap-1">In Transit <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{s.inTransitCount || 0}</Badge></TabsTrigger>
          <TabsTrigger value="delivered" className="gap-1">Delivered <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{s.deliveredCount || 0}</Badge></TabsTrigger>
          <TabsTrigger value="flagged" className="gap-1">Flagged {s.flaggedCount > 0 && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">{s.flaggedCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="returns" className="gap-1">Returns <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{s.pendingReturnCount || 0}</Badge></TabsTrigger>
        </TabsList>
      </Tabs>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Shopify Orders</CardTitle></CardHeader>
            <CardContent>
              <Table><TableHeader><TableRow><TableHead>Day</TableHead><TableHead className="text-right">Orders</TableHead><TableHead className="text-right">Fulfilled</TableHead><TableHead className="text-right">Pending</TableHead></TableRow></TableHeader>
                <TableBody>{dailyOrders.map((d: any) => <TableRow key={d.day}><TableCell className="text-sm font-medium">{fmtDay(d.day)}</TableCell><TableCell className="text-right font-semibold">{d.placed}</TableCell><TableCell className="text-right text-green-600">{d.fulfilled}</TableCell><TableCell className="text-right">{Number(d.unfulfilled) > 0 ? <span className="text-yellow-600">{d.unfulfilled}</span> : "0"}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Bosta Shipments</CardTitle></CardHeader>
            <CardContent>
              <Table><TableHeader><TableRow><TableHead>Day</TableHead><TableHead className="text-right">Sent</TableHead><TableHead className="text-right text-green-600">Delivered</TableHead><TableHead className="text-right text-red-600">Returned</TableHead><TableHead className="text-right">RTO</TableHead><TableHead className="text-right">Exch</TableHead></TableRow></TableHeader>
                <TableBody>{dailyShipments.map((d: any) => <TableRow key={d.day}><TableCell className="text-sm font-medium">{fmtDay(d.day)}</TableCell><TableCell className="text-right">{d.send}</TableCell><TableCell className="text-right text-green-600 font-medium">{d.delivered}</TableCell><TableCell className="text-right">{Number(d.returned) > 0 ? <span className="text-red-600">{d.returned}</span> : "0"}</TableCell><TableCell className="text-right">{d.rto}</TableCell><TableCell className="text-right">{d.exchange}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* AWAITING PICKUP */}
      {tab === "awaiting-pickup" && (
        <TabSection title={`${awaitingPickup.length} orders awaiting Bosta pickup`} desc="Shipment created on Bosta, courier hasn't picked up yet." value={s.awaitingPickupValue} count={awaitingPickup.length} empty="No orders awaiting pickup" emptyIcon={Package}>
          <OpsTable rows={awaitingPickup} router={router} cols={["order","customer","phone","city","tracking","links","total"]} />
        </TabSection>
      )}

      {/* IN TRANSIT */}
      {tab === "in-transit" && (
        <TabSection title={`${inTransit.length} orders on the way`} desc="Picked up by Bosta and heading to customer." value={s.inTransitValue} count={inTransit.length} empty="Nothing in transit" emptyIcon={Truck}>
          <OpsTable rows={inTransit} router={router} cols={["order","customer","city","bostaStatus","attempts","tracking","links","total"]} />
        </TabSection>
      )}

      {/* DELIVERED */}
      {tab === "delivered" && (
        <TabSection title={`${delivered.length} orders delivered`} desc="Successfully received by customer." value={s.deliveredValue} count={delivered.length} color="green" empty="No deliveries yet" emptyIcon={CheckCircle2}>
          <OpsTable rows={delivered} router={router} cols={["order","customer","city","delivered","tracking","links","total"]} colorTotal="green" />
        </TabSection>
      )}

      {/* FLAGGED */}
      {tab === "flagged" && (
        <div className="space-y-4">
          {s.flaggedCount === 0 && <EmptyState icon={CheckCircle2} title="No issues" description="All orders are on track." />}

          {noShipment.length > 0 && (
            <FlagCard icon={Package} color="yellow" title={`${noShipment.length} fulfilled but zero Bosta activity`} desc="Order fulfilled on Shopify but has absolutely no shipment on Bosta — may need to be created manually.">
              <OpsTable rows={noShipment} router={router} cols={["order","customer","phone","age","links","total"]} />
            </FlagCard>
          )}

          {stuckPickup.length > 0 && (
            <FlagCard icon={Clock} color="red" title={`${stuckPickup.length} stuck at "Pickup Requested" (2+ days)`} desc="Bosta shipment was created but the courier never picked it up. Contact Bosta to reschedule pickup.">
              <OpsTable rows={stuckPickup} router={router} cols={["order","customer","phone","age","bostaStatus","tracking","links","total"]} />
            </FlagCard>
          )}

          {awaitingAction.length > 0 && (
            <FlagCard icon={AlertCircle} color="red" title={`${awaitingAction.length} "Awaiting Action" on Bosta`} desc="Bosta has flagged these shipments for manual action — open in Bosta dashboard to resolve.">
              <OpsTable rows={awaitingAction} router={router} cols={["order","customer","phone","bostaStatus","tracking","links","total"]} />
            </FlagCard>
          )}

          {lateTransit.length > 0 && (
            <FlagCard icon={Truck} color="orange" title={`${lateTransit.length} late in transit (2+ days, not delivered)`} desc="Order is in Bosta's system but hasn't been delivered or returned after 2+ days — may need follow-up.">
              <OpsTable rows={lateTransit} router={router} cols={["order","customer","city","age","bostaStatus","attempts","tracking","links","total"]} />
            </FlagCard>
          )}
        </div>
      )}

      {/* RETURNS */}
      {tab === "returns" && (
        pendingReturns.length === 0 ? <EmptyState icon={RotateCcw} title="No pending returns" /> : (
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">{pendingReturns.length} returns/exchanges being shipped back</CardTitle></CardHeader>
            <CardContent>
              <Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Type</TableHead><TableHead>Bosta Status</TableHead><TableHead>Tracking</TableHead><TableHead>Links</TableHead><TableHead className="text-right">Value</TableHead></TableRow></TableHeader>
                <TableBody>{pendingReturns.map((o: any, i: number) => (
                  <TableRow key={i} className="cursor-pointer" onClick={() => router.push(`/orders/${o.id}`)}>
                    <TableCell><span className="font-semibold text-primary text-sm">{formatNovaOsId(o.novaOsNumber)}</span></TableCell>
                    <TableCell className="text-sm">{o.customerName || "—"}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{o.shipmentType === "return_to_origin" ? "RTO" : o.shipmentType === "exchange" ? "Exchange" : "Return Pickup"}</Badge></TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{o.bostaStateValue || o.status}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{o.trackingNumber || "—"}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>{o.trackingNumber && <a href={`${BOSTA}/${o.bostaDeliveryId || o.trackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-orange-600 hover:underline">Bosta</a>}</TableCell>
                    <TableCell className="text-right font-medium text-sm">{formatCurrency(o.totalPrice)}</TableCell>
                  </TableRow>
                ))}</TableBody></Table>
            </CardContent></Card>
        )
      )}
    </div>
  );
}

function fmtDay(d: string) { return new Date(d).toLocaleDateString("en-EG", { weekday: "short", month: "short", day: "numeric" }); }

function StatCard({ label, count, value, color, icon: Icon, desc }: { label: string; count: number; value?: number; color: string; icon: any; desc?: string }) {
  const c = color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-600 dark:text-red-400" : color === "blue" ? "text-blue-600" : color === "yellow" ? "text-yellow-600" : "";
  return (
    <Card><CardContent className="p-4">
      <div className="flex items-center gap-2 mb-1"><Icon className={cn("h-4 w-4", c)} /><span className="text-xs text-muted-foreground">{label}</span></div>
      <p className={cn("text-xl font-bold", c)}>{count}</p>
      {value != null && value > 0 && <p className="text-xs text-muted-foreground">{formatCurrency(value)}</p>}
      {desc && <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>}
    </CardContent></Card>
  );
}

function TabSection({ title, desc, value, count, color, empty, emptyIcon, children }: { title: string; desc: string; value?: number; count: number; color?: string; empty: string; emptyIcon: any; children: React.ReactNode }) {
  if (count === 0) return <EmptyState icon={emptyIcon} title={empty} />;
  const c = color === "green" ? "text-green-600 dark:text-green-400" : "";
  return (
    <Card><CardHeader className="pb-2">
      <div className="flex items-center justify-between">
        <div><CardTitle className={cn("text-sm", c)}>{title}</CardTitle><p className="text-xs text-muted-foreground">{desc}</p></div>
        {value != null && value > 0 && <div className="text-right"><p className={cn("text-lg font-bold", c)}>{formatCurrency(value)}</p><p className="text-[10px] text-muted-foreground">{count} orders</p></div>}
      </div>
    </CardHeader><CardContent>{children}</CardContent></Card>
  );
}

function FlagCard({ icon: Icon, color, title, desc, children }: { icon: any; color: string; title: string; desc: string; children: React.ReactNode }) {
  const border = color === "red" ? "border-red-500/30" : color === "yellow" ? "border-yellow-500/30" : "border-orange-500/30";
  const iconC = color === "red" ? "text-red-600" : color === "yellow" ? "text-yellow-600" : "text-orange-600";
  return (
    <Card className={cn("border", border)}>
      <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Icon className={cn("h-4 w-4", iconC)} />{title}</CardTitle><p className="text-xs text-muted-foreground">{desc}</p></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

type Col = "order"|"customer"|"phone"|"city"|"age"|"bostaStatus"|"attempts"|"tracking"|"delivered"|"links"|"total";

function OpsTable({ rows, router, cols, colorTotal }: { rows: any[]; router: any; cols: Col[]; colorTotal?: string }) {
  const heads: Record<Col, string> = { order: "Order", customer: "Customer", phone: "Phone", city: "City", age: "Age", bostaStatus: "Bosta Status", attempts: "Attempts", tracking: "Tracking", delivered: "Delivered", links: "Links", total: "Total" };
  const totalC = colorTotal === "green" ? "text-green-600 dark:text-green-400" : "";
  return (
    <Table>
      <TableHeader><TableRow>{cols.map(c => <TableHead key={c} className={c === "total" ? "text-right" : ""}>{heads[c]}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {rows.map((o: any, i: number) => {
          const age = Math.floor((Date.now() - new Date(o.placedAt).getTime()) / 86400000);
          return (
            <TableRow key={i} className="cursor-pointer" onClick={() => router.push(`/orders/${o.id}`)}>
              {cols.map(c => {
                if (c === "order") return <TableCell key={c}><span className="font-semibold text-primary text-sm">{formatNovaOsId(o.novaOsNumber)}</span><p className="text-[10px] text-muted-foreground">#{o.orderNumber}</p></TableCell>;
                if (c === "customer") return <TableCell key={c} className="text-sm">{o.customerName || "—"}</TableCell>;
                if (c === "phone") return <TableCell key={c} className="text-xs text-muted-foreground">{o.customerPhone || "—"}</TableCell>;
                if (c === "city") return <TableCell key={c} className="text-sm">{o.dropoffCity || "—"}</TableCell>;
                if (c === "age") return <TableCell key={c}><span className={cn("text-sm font-medium", age >= 3 ? "text-red-600" : age >= 2 ? "text-yellow-600" : "")}>{age}d</span></TableCell>;
                if (c === "bostaStatus") return <TableCell key={c}><Badge variant="outline" className="text-[10px]">{o.bostaStateValue || "—"}</Badge></TableCell>;
                if (c === "attempts") return <TableCell key={c} className={cn("text-sm", (o.attemptsCount || 0) >= 2 ? "text-red-600 font-medium" : "")}>{o.attemptsCount || 0}</TableCell>;
                if (c === "tracking") return <TableCell key={c} className="font-mono text-xs">{o.trackingNumber || "—"}</TableCell>;
                if (c === "delivered") return <TableCell key={c} className="text-xs text-muted-foreground">{o.deliveredAt ? formatRelativeDate(o.deliveredAt) : "—"}</TableCell>;
                if (c === "links") return <TableCell key={c} onClick={(e) => e.stopPropagation()}><div className="flex gap-2">{o.shopifyOrderId && <a href={`${SHOPIFY}/orders/${o.shopifyOrderId}`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-600 hover:underline">Shopify</a>}{o.trackingNumber && <a href={`${BOSTA}/${o.bostaDeliveryId || o.trackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-orange-600 hover:underline">Bosta</a>}</div></TableCell>;
                if (c === "total") return <TableCell key={c} className={cn("text-right font-medium text-sm", totalC)}>{formatCurrency(o.totalPrice)}</TableCell>;
                return null;
              })}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
