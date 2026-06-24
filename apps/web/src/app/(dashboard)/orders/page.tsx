"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, AlertTriangle, Truck, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, formatRelativeDate, formatNovaOsId } from "@/lib/utils";
import { useOrders } from "@/lib/hooks/use-orders";
import { apiClient } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";

const PAGE_SIZE = 25;
const SHOPIFY_ADMIN = "https://admin.shopify.com/store/wcky1m-jx";

export default function OrdersPage() {
  const router = useRouter();
  const [tab, setTab] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [paymentFilter, setPaymentFilter] = React.useState("all");
  const [fulfillmentFilter, setFulfillmentFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, paymentFilter, fulfillmentFilter, tab]);

  const params: Record<string, string> = {
    page: String(page),
    limit: String(PAGE_SIZE),
    sortBy: "placed_at",
    sortOrder: "desc",
    from: "2026-06-01",
  };
  if (debouncedSearch) params.search = debouncedSearch;
  if (statusFilter !== "all") params.status = statusFilter;
  if (paymentFilter !== "all") params.financialStatus = paymentFilter;
  if (fulfillmentFilter !== "all") params.fulfillmentStatus = fulfillmentFilter;

  const { data, isLoading, error } = useOrders(params);

  const { data: flaggedData } = useQuery({
    queryKey: ["orders", "flagged", page],
    queryFn: () => apiClient<any>("/api/orders/flagged", { params: { page: String(page), limit: String(PAGE_SIZE) } }),
    enabled: tab === "flagged",
  });

  const hasFilters = search !== "" || statusFilter !== "all" || paymentFilter !== "all" || fulfillmentFilter !== "all";
  function clearFilters() { setSearch(""); setDebouncedSearch(""); setStatusFilter("all"); setPaymentFilter("all"); setFulfillmentFilter("all"); setPage(1); }

  const activeData = tab === "flagged" ? flaggedData : data;
  const activeLoading = tab === "flagged" ? false : isLoading;
  const orders = activeData?.data ?? [];
  const total = activeData?.total ?? 0;
  const totalPages = activeData?.totalPages ?? 1;
  const flaggedCount = flaggedData?.total ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
        <p className="text-sm text-muted-foreground">{activeLoading ? "Loading..." : `${total} orders`}</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All Orders</TabsTrigger>
          <TabsTrigger value="flagged" className="gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />Flagged
            {flaggedCount > 0 && <Badge variant="destructive" className="text-[10px] px-1.5 py-0 min-w-[20px]">{flaggedCount}</Badge>}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "all" && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search orders..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={paymentFilter} onValueChange={setPaymentFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Payment" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
              <SelectItem value="partially_refunded">Partially Refunded</SelectItem>
            </SelectContent>
          </Select>
          <Select value={fulfillmentFilter} onValueChange={setFulfillmentFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Fulfillment" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Fulfillment</SelectItem>
              <SelectItem value="unfulfilled">Unfulfilled</SelectItem>
              <SelectItem value="fulfilled">Fulfilled</SelectItem>
              <SelectItem value="partially_fulfilled">Partially Fulfilled</SelectItem>
            </SelectContent>
          </Select>
          {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}><X className="h-4 w-4 mr-1" />Clear</Button>}
        </div>
      )}

      {tab === "flagged" && (
        <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium">Orders Not Synced to Bosta</p>
            <p className="text-xs text-muted-foreground mt-1">These Shopify orders have no Bosta shipment linked. They may need to be created manually in Bosta.</p>
          </div>
        </div>
      )}

      {activeLoading && (
        <div className="rounded-md border"><Table><TableHeader><TableRow>
          {["Order", "Customer", "Date", "Total", "Payment", "Fulfillment", "Bosta", "Links"].map(h => <TableHead key={h}>{h}</TableHead>)}
        </TableRow></TableHeader><TableBody>
          {Array.from({ length: 10 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 8 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>)}</TableRow>)}
        </TableBody></Table></div>
      )}

      {error && !activeLoading && <EmptyState title="Failed to load orders" description={error.message || "Could not connect to the API."} />}

      {!activeLoading && !error && orders.length === 0 && (
        <EmptyState
          title={tab === "flagged" ? "No flagged orders" : "No orders found"}
          description={tab === "flagged" ? "All orders have Bosta shipments." : "Try adjusting your filters."}
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : undefined}
        />
      )}

      {!activeLoading && !error && orders.length > 0 && (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead>Bosta</TableHead>
                <TableHead>Links</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order: any) => {
                const shipCount = Number(order.shipmentCount ?? 0);
                return (
                  <TableRow key={order.id} className="cursor-pointer" onClick={() => router.push(`/orders/${order.id}`)}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <Link href={`/orders/${order.id}`} className="font-semibold text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
                          {formatNovaOsId(order.novaOsNumber)}
                        </Link>
                        <p className="text-xs text-muted-foreground">#{order.orderNumber}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{order.customerName || "—"}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{formatRelativeDate(order.placedAt)}</TableCell>
                    <TableCell className="text-right font-medium text-sm">{formatCurrency(order.totalPrice)}</TableCell>
                    <TableCell><StatusBadge status={order.financialStatus} /></TableCell>
                    <TableCell>{order.fulfillmentStatus ? <StatusBadge status={order.fulfillmentStatus} /> : <span className="text-sm text-muted-foreground">—</span>}</TableCell>
                    <TableCell>
                      {shipCount > 0 ? (
                        <Badge variant="outline" className="text-[10px] border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400">
                          <Truck className="h-3 w-3 mr-1" />{shipCount}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] border-yellow-500/50 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
                          <AlertTriangle className="h-3 w-3 mr-1" />None
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        {order.shopifyOrderId && (
                          <a href={`${SHOPIFY_ADMIN}/orders/${order.shopifyOrderId}`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5">
                            Shopify<ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
