"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search, X, RotateCcw, DollarSign, Truck, Plus, ArrowLeftRight,
  AlertCircle, Pencil, Trash2, Save,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNovaOsId, formatRelativeDate } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const BOSTA_DASHBOARD = "https://business.bosta.co/deliveries";

export default function ReturnsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState("returned");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [addOpen, setAddOpen] = React.useState(false);
  const [addForm, setAddForm] = React.useState({ orderNumber: "", reason: "", amount: "", type: "refund" });
  const [addSaving, setAddSaving] = React.useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => { setPage(1); }, [tab]);

  const params: Record<string, string> = { page: String(page), limit: "50" };
  if (debouncedSearch) params.search = debouncedSearch;

  const { data: refundsData, isLoading: refundsLoading, isError, error } = useQuery({
    queryKey: ["returns", params],
    queryFn: () => apiClient<any>("/api/returns", { params }),
    refetchInterval: 30_000,
  });

  const { data: bostaReturns } = useQuery({
    queryKey: ["returns", "bosta", "returned", page],
    queryFn: () => apiClient<any>("/api/returns/bosta", { params: { tab: "returned", page: String(page), limit: "50" } }),
    refetchInterval: 30_000,
  });

  const { data: bostaExchanges } = useQuery({
    queryKey: ["returns", "bosta", "exchanges"],
    queryFn: () => apiClient<any>("/api/returns/bosta", { params: { tab: "exchanges", limit: "50" } }),
    refetchInterval: 30_000,
  });

  const { data: bostaUnsuccessful } = useQuery({
    queryKey: ["returns", "bosta", "unsuccessful"],
    queryFn: () => apiClient<any>("/api/returns/bosta", { params: { tab: "unsuccessful", limit: "50" } }),
    refetchInterval: 30_000,
  });

  const refunds: any[] = refundsData?.data ?? [];
  const stats = refundsData?.stats ?? {};

  const bostaReturnsList: any[] = bostaReturns?.data ?? [];
  const exchanges: any[] = bostaExchanges?.data ?? [];
  const unsuccessful: any[] = bostaUnsuccessful?.data ?? [];

  const totalRefunds = refundsData?.total ?? 0;
  const totalPages = tab === "refunds" ? (refundsData?.totalPages ?? 1) : tab === "returned" ? (bostaReturns?.totalPages ?? 1) : 1;
  const bostaReturnCount = bostaReturns?.total ?? 0;

  async function handleAddReturn() {
    setAddSaving(true);
    try {
      await apiClient("/api/returns/manual", {
        method: "POST",
        body: JSON.stringify(addForm),
      });
      qc.invalidateQueries({ queryKey: ["returns"] });
      setAddOpen(false);
      setAddForm({ orderNumber: "", reason: "", amount: "", type: "refund" });
    } catch (err) {
      console.error(err);
    } finally {
      setAddSaving(false);
    }
  }

  if (refundsLoading) {
    return (
      <div className="space-y-6">
        <div><h1 className="text-2xl font-bold tracking-tight">Returns & Exchanges</h1></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
        <Skeleton className="h-10 w-full" />
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Returns & Exchanges</h1>
          <p className="text-muted-foreground text-sm">Track refunds, exchanges and unsuccessful orders</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Return</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Manual Return</DialogTitle></DialogHeader>
            <div className="space-y-3 pt-2">
              <Input placeholder="Order number (e.g. 7150)" value={addForm.orderNumber} onChange={(e) => setAddForm(f => ({ ...f, orderNumber: e.target.value }))} />
              <Input placeholder="Reason" value={addForm.reason} onChange={(e) => setAddForm(f => ({ ...f, reason: e.target.value }))} />
              <Input placeholder="Amount (EGP)" type="number" value={addForm.amount} onChange={(e) => setAddForm(f => ({ ...f, amount: e.target.value }))} />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAddReturn} disabled={addSaving || !addForm.orderNumber}>
                  <Save className="h-4 w-4 mr-1" />{addSaving ? "Saving..." : "Save"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Bosta Returns" value={String(bostaReturnCount)} icon={RotateCcw} />
        <KpiCard title="Return Shipments" value={String(stats.returnShipments ?? 0)} icon={Truck} />
        <KpiCard title="Return Shipping Cost" value={formatCurrency(Number(stats.returnShippingCost ?? 0))} icon={DollarSign} />
        <KpiCard title="Total Return Cost" value={formatCurrency(Number(stats.returnShippingCost ?? 0) + (bostaReturnCount * 17))} icon={Truck} />
      </div>
      <p className="text-xs text-muted-foreground -mt-3">Total return cost includes RTO shipping + cleaning (EGP 12) + repackaging (EGP 5) per returned order</p>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="returned" className="gap-1.5">
            <Truck className="h-3.5 w-3.5" />Bosta Returns
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{bostaReturnCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="refunds" className="gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />Refunds
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{totalRefunds}</Badge>
          </TabsTrigger>
          <TabsTrigger value="exchanges" className="gap-1.5">
            <ArrowLeftRight className="h-3.5 w-3.5" />Exchanges
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{exchanges.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="unsuccessful" className="gap-1.5">
            <AlertCircle className="h-3.5 w-3.5" />Unsuccessful
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{unsuccessful.length}</Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Search */}
      {tab === "refunds" && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search by customer or order..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {search && <Button variant="ghost" size="icon" onClick={() => setSearch("")}><X className="h-4 w-4" /></Button>}
        </div>
      )}

      {/* Bosta Returns Table */}
      {tab === "returned" && (
        bostaReturnsList.length === 0 ? (
          <EmptyState icon={Truck} title="No Bosta returns" description="Returned shipments from Bosta will appear here." />
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tracking #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">COD</TableHead>
                  <TableHead className="text-right">Shipping Cost</TableHead>
                  <TableHead>Bosta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bostaReturnsList.map((sh: any) => (
                  <TableRow key={sh.id}>
                    <TableCell className="font-mono text-xs">{sh.bostaTrackingNumber}</TableCell>
                    <TableCell className="text-sm">{sh.receiverName || "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{sh.receiverPhone || "—"}</TableCell>
                    <TableCell className="text-sm">{sh.dropoffCity || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {sh.shipmentType === "send" ? "Send" : sh.shipmentType === "return_to_origin" ? "RTO" : sh.shipmentType === "exchange" ? "Exchange" : sh.shipmentType === "customer_return_pickup" ? "Return Pickup" : sh.shipmentType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(Number(sh.codAmount || 0))}</TableCell>
                    <TableCell className="text-right text-sm text-red-600 dark:text-red-400">{formatCurrency(Number(sh.shippingCost || 0))}</TableCell>
                    <TableCell>
                      <a href={`${BOSTA_DASHBOARD}/${sh.bostaDeliveryId || sh.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-xs text-orange-600 dark:text-orange-400 hover:underline">View</a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}

      {/* Refunds Table */}
      {tab === "refunds" && (
        refunds.length === 0 ? (
          <EmptyState icon={RotateCcw} title="No refunds found" description={search ? "Try a different search." : "Refunds will appear here."} />
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Refund</TableHead>
                  <TableHead className="text-right">Order Total</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refunds.map((r: any) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/orders/${r.orderId}`)}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <span className="font-semibold text-primary text-sm font-mono">{r.novaOsNumber ? formatNovaOsId(Number(r.novaOsNumber)) : "—"}</span>
                        <p className="text-xs text-muted-foreground">#{r.orderNumber}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{r.customerName || "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate">{r.reason || "—"}</TableCell>
                    <TableCell><StatusBadge status={r.status ?? "refunded"} /></TableCell>
                    <TableCell className="text-right text-red-600 dark:text-red-400 font-medium text-sm">{formatCurrency(Number(r.amount ?? 0))}</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">{formatCurrency(Number(r.totalPrice ?? 0))}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.refundedAt ? formatRelativeDate(r.refundedAt) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}

      {/* Exchanges Table */}
      {tab === "exchanges" && (
        exchanges.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No exchanges" description="Exchange shipments from Bosta will appear here." />
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tracking #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">COD</TableHead>
                  <TableHead className="text-right">Shipping Cost</TableHead>
                  <TableHead>Bosta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exchanges.map((sh: any) => (
                  <TableRow key={sh.id}>
                    <TableCell className="font-mono text-xs">{sh.bostaTrackingNumber}</TableCell>
                    <TableCell className="text-sm">{sh.receiverName || "—"}</TableCell>
                    <TableCell className="text-sm">{sh.dropoffCity || "—"}</TableCell>
                    <TableCell><StatusBadge status={sh.status} /></TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(Number(sh.codAmount || 0))}</TableCell>
                    <TableCell className="text-right text-sm text-red-600 dark:text-red-400">{formatCurrency(Number(sh.shippingCost || 0))}</TableCell>
                    <TableCell>
                      <a href={`${BOSTA_DASHBOARD}/${sh.bostaDeliveryId || sh.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-xs text-orange-600 dark:text-orange-400 hover:underline">
                        View
                      </a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}

      {/* Unsuccessful Table */}
      {tab === "unsuccessful" && (
        unsuccessful.length === 0 ? (
          <EmptyState icon={AlertCircle} title="No unsuccessful orders" description="Cancelled and returned shipments will appear here." />
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tracking #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead className="text-right">COD</TableHead>
                  <TableHead className="text-right">Shipping Cost</TableHead>
                  <TableHead>Bosta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unsuccessful.map((sh: any) => (
                  <TableRow key={sh.id}>
                    <TableCell className="font-mono text-xs">{sh.bostaTrackingNumber}</TableCell>
                    <TableCell className="text-sm">{sh.receiverName || "—"}</TableCell>
                    <TableCell className="text-sm">{sh.dropoffCity || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {sh.shipmentType === "send" ? "Send" : sh.shipmentType === "return_to_origin" ? "RTO" : sh.shipmentType === "exchange" ? "Exchange" : sh.shipmentType}
                      </Badge>
                    </TableCell>
                    <TableCell><StatusBadge status={sh.status} /></TableCell>
                    <TableCell className="text-center text-sm">{sh.attemptsCount || 0}</TableCell>
                    <TableCell className="text-right text-sm">{formatCurrency(Number(sh.codAmount || 0))}</TableCell>
                    <TableCell className="text-right text-sm text-red-600 dark:text-red-400">{formatCurrency(Number(sh.shippingCost || 0))}</TableCell>
                    <TableCell>
                      <a href={`${BOSTA_DASHBOARD}/${sh.bostaDeliveryId || sh.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-xs text-orange-600 dark:text-orange-400 hover:underline">
                        View
                      </a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}

      {/* Pagination for refunds tab */}
      {tab === "refunds" && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
