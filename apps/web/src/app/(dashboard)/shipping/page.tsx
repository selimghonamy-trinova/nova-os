"use client";

import * as React from "react";
import {
  Search,
  Copy,
  Check,
  X,
  Truck,
  Download,
  CheckCircle2,
  Package,
  ArrowUpDown,
  XCircle,
  RotateCcw,
  Clock,
  MapPin,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, formatRelativeDate } from "@/lib/utils";
import { useShipments } from "@/lib/hooks/use-shipments";

// ---------------------------------------------------------------------------
// Status tabs — mapped to real DB shipment_status enum
// ---------------------------------------------------------------------------

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "picked_up", label: "Picked Up" },
  { value: "in_transit", label: "In Transit" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-400",
  picked_up: "bg-blue-400",
  in_transit: "bg-blue-500",
  delivered: "bg-green-500",
  returned: "bg-orange-500",
  cancelled: "bg-red-500",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  pending: "border-gray-400/30 bg-gray-400/10 text-gray-700 dark:text-gray-300",
  picked_up: "border-blue-400/30 bg-blue-400/10 text-blue-700 dark:text-blue-300",
  in_transit: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  delivered: "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400",
  returned: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  cancelled: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
};

// ---------------------------------------------------------------------------
// Shipment type labels
// ---------------------------------------------------------------------------

const TYPE_LABELS: Record<string, string> = {
  send: "Send",
  return_to_origin: "RTO",
  customer_return_pickup: "Return Pickup",
  exchange: "Exchange",
};

const TYPE_STYLES: Record<string, string> = {
  send: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  return_to_origin: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  customer_return_pickup: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  exchange: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ---------------------------------------------------------------------------
// Small reusable bits
// ---------------------------------------------------------------------------

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="ml-1 inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
      title="Copy tracking number"
    >
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

function exportCsv(rows: any[]) {
  const headers = [
    "Tracking #", "Bosta ID", "Status", "Type", "Bosta State",
    "COD Amount", "COD Collected", "Customer", "Phone", "City", "Address",
    "Business Ref", "Attempts", "Shipped At", "Delivered At", "Created At",
  ];

  const csvRows = rows.map((s: any) => [
    s.bostaTrackingNumber, s.bostaDeliveryId, s.status, s.shipmentType, s.bostaStateValue,
    s.codAmount, s.codCollected, s.receiverName, s.receiverPhone, s.dropoffCity, s.dropoffAddress,
    s.businessReference, s.attemptsCount, s.shippedAt, s.deliveredAt, s.createdAt,
  ]);

  const csv = [headers, ...csvRows]
    .map((r) => r.map((v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shipments-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function ShippingLoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-64 mt-2" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-24" />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="rounded-md border">
        <div className="p-4 space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function ShippingPage() {
  const [search, setSearch] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [cityFilter, setCityFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  const params = React.useMemo(() => {
    const p: Record<string, string> = {
      page: String(page),
      limit: "50",
    };
    if (activeTab !== "all") p.status = activeTab;
    return p;
  }, [activeTab, page]);

  const { data: response, isLoading, isError, error } = useShipments(params);

  const shipments: any[] = response?.data ?? [];
  const totalShipments = response?.total ?? 0;
  const totalPages = response?.totalPages ?? 1;

  // Derive city list from current page
  const cities = React.useMemo(() => {
    const set = new Set(shipments.map((s: any) => s.dropoffCity).filter(Boolean));
    return Array.from(set).sort() as string[];
  }, [shipments]);

  // Status counts from current data
  const statusCounts = React.useMemo(() => {
    const c: Record<string, number> = { all: totalShipments };
    for (const s of shipments) {
      c[s.status] = (c[s.status] || 0) + 1;
    }
    return c;
  }, [shipments, totalShipments]);

  // Client-side filtering (search, type, city)
  const filtered = React.useMemo(() => {
    let result = [...shipments];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          (s.bostaTrackingNumber ?? "").toLowerCase().includes(q) ||
          (s.bostaDeliveryId ?? "").toLowerCase().includes(q) ||
          (s.receiverName ?? "").toLowerCase().includes(q) ||
          (s.receiverPhone ?? "").includes(q) ||
          (s.businessReference ?? "").toLowerCase().includes(q) ||
          (s.dropoffCity ?? "").toLowerCase().includes(q)
      );
    }

    if (typeFilter !== "all") result = result.filter((s) => s.shipmentType === typeFilter);
    if (cityFilter !== "all") result = result.filter((s) => s.dropoffCity === cityFilter);

    return result;
  }, [shipments, search, typeFilter, cityFilter]);

  const hasFilters = search !== "" || activeTab !== "all" || typeFilter !== "all" || cityFilter !== "all";

  function clearFilters() {
    setSearch("");
    setActiveTab("all");
    setTypeFilter("all");
    setCityFilter("all");
    setPage(1);
  }

  // Selection
  const allSelected = filtered.length > 0 && selectedIds.size === filtered.length;
  const someSelected = selectedIds.size > 0 && !allSelected;

  function toggleAll() {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((s) => s.id)));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (isLoading) return <ShippingLoadingSkeleton />;

  if (isError) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shipping</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage shipments and track deliveries via Bosta</p>
        </div>
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="rounded-full bg-red-500/10 p-5 mb-4">
            <XCircle className="h-10 w-10 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold">Failed to load shipments</h3>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-sm">
            {error instanceof Error ? error.message : "An unexpected error occurred."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shipping</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalShipments.toLocaleString()} shipments synced from Bosta
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* KPI summary bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="flex items-center gap-2 mr-4">
          <Package className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{totalShipments.toLocaleString()} Total</span>
        </div>
        <div className="h-4 w-px bg-border hidden sm:block" />
        {STATUS_TABS.filter((t) => t.value !== "all").map((t) => {
          const count = statusCounts[t.value] || 0;
          if (count === 0 && activeTab === "all") return null;
          return (
            <button
              key={t.value}
              onClick={() => { setActiveTab(t.value); setPage(1); }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent ${
                activeTab === t.value ? "bg-accent border-border" : ""
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${STATUS_COLORS[t.value] ?? "bg-gray-400"}`} />
              {t.label}: {count}
            </button>
          );
        })}
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_TABS.map((tab) => (
          <Button
            key={tab.value}
            variant={activeTab === tab.value ? "default" : "outline"}
            size="sm"
            onClick={() => { setActiveTab(tab.value); setPage(1); }}
            className="gap-1.5 text-xs h-8"
          >
            {tab.label}
          </Button>
        ))}
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">
            <X className="h-3.5 w-3.5 mr-1" />
            Clear all
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tracking #, name, phone, ref..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); }}>
          <SelectTrigger className="w-[150px] h-9 text-xs">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="send">Send</SelectItem>
            <SelectItem value="return_to_origin">Return to Origin</SelectItem>
            <SelectItem value="customer_return_pickup">Return Pickup</SelectItem>
            <SelectItem value="exchange">Exchange</SelectItem>
          </SelectContent>
        </Select>

        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="w-[140px] h-9 text-xs">
            <SelectValue placeholder="City" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cities</SelectItem>
            {cities.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {shipments.length === 0 && !hasFilters ? (
        <EmptyState
          title="No shipments yet"
          description="Shipments will appear here once synced with Bosta."
          icon={Truck}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No shipments found"
          description="Try adjusting your search or filters."
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : undefined}
        />
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected}
                    // @ts-expect-error indeterminate
                    indeterminate={someSelected}
                    onCheckedChange={toggleAll}
                  />
                </TableHead>
                <TableHead className="min-w-[160px]">Tracking</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-[140px]">Customer</TableHead>
                <TableHead>City</TableHead>
                <TableHead className="text-right">COD</TableHead>
                <TableHead className="text-right">Collected</TableHead>
                <TableHead>Ref</TableHead>
                <TableHead className="text-center">Attempts</TableHead>
                <TableHead>Shipped</TableHead>
                <TableHead>Delivered</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s: any) => {
                const codNum = parseFloat(s.codAmount || "0");
                const collectedNum = parseFloat(s.codCollected || "0");
                return (
                  <TableRow
                    key={s.id}
                    className={`cursor-pointer transition-colors ${selectedIds.has(s.id) ? "bg-accent/50" : ""}`}
                    onClick={() => toggleOne(s.id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selectedIds.has(s.id)} onCheckedChange={() => toggleOne(s.id)} />
                    </TableCell>

                    {/* Tracking */}
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-sm font-mono">{s.bostaTrackingNumber}</span>
                          <CopyButton text={s.bostaTrackingNumber} />
                        </div>
                        {s.bostaDeliveryId && (
                          <div className="text-[11px] text-muted-foreground font-mono truncate max-w-[140px]" title={s.bostaDeliveryId}>
                            {s.bostaDeliveryId}
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Type */}
                    <TableCell>
                      <Badge variant="outline" className={`text-[11px] ${TYPE_STYLES[s.shipmentType] ?? TYPE_STYLES.send}`}>
                        {TYPE_LABELS[s.shipmentType] ?? s.shipmentType}
                      </Badge>
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full flex-shrink-0 ${STATUS_COLORS[s.status] ?? "bg-gray-400"}`} />
                        <span className="text-sm">{statusLabel(s.status)}</span>
                      </div>
                      {s.bostaStateValue && s.bostaStateValue !== statusLabel(s.status) && (
                        <div className="text-[10px] text-muted-foreground mt-0.5">{s.bostaStateValue}</div>
                      )}
                    </TableCell>

                    {/* Customer */}
                    <TableCell>
                      <div>
                        <div className="font-medium text-sm">{s.receiverName ?? "-"}</div>
                        {s.receiverPhone && <div className="text-xs text-muted-foreground">{s.receiverPhone}</div>}
                      </div>
                    </TableCell>

                    {/* City */}
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {s.dropoffCity && <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />}
                        <span className="text-sm">{s.dropoffCity ?? "-"}</span>
                      </div>
                    </TableCell>

                    {/* COD */}
                    <TableCell className="text-right text-sm font-medium">
                      {codNum > 0 ? formatCurrency(codNum) : "-"}
                    </TableCell>

                    {/* Collected */}
                    <TableCell className="text-right text-sm">
                      {collectedNum > 0 ? (
                        <span className={collectedNum >= codNum ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}>
                          {formatCurrency(collectedNum)}
                        </span>
                      ) : codNum > 0 ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        "-"
                      )}
                    </TableCell>

                    {/* Business Reference (Shopify order #) */}
                    <TableCell>
                      <span className="text-sm font-mono">{s.businessReference ?? "-"}</span>
                    </TableCell>

                    {/* Attempts */}
                    <TableCell className="text-center">
                      <span className={`text-sm font-mono ${(s.attemptsCount || 0) > 2 ? "text-red-600 dark:text-red-400 font-semibold" : ""}`}>
                        {s.attemptsCount ?? 0}
                      </span>
                    </TableCell>

                    {/* Shipped */}
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {s.shippedAt ? formatRelativeDate(s.shippedAt) : "-"}
                    </TableCell>

                    {/* Delivered */}
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {s.deliveredAt ? formatRelativeDate(s.deliveredAt) : "-"}
                    </TableCell>

                    {/* Created */}
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatRelativeDate(s.createdAt)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages} ({totalShipments.toLocaleString()} shipments)
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-xl animate-in slide-in-from-bottom-5">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <div className="h-4 w-px bg-border" />
          <Button variant="outline" size="sm" onClick={() => exportCsv(filtered.filter((s) => selectedIds.has(s.id)))}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
