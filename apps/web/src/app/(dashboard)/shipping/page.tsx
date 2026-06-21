"use client";

import * as React from "react";
import {
  Search,
  Copy,
  Check,
  X,
  Printer,
  Truck,
  Download,
  CheckCircle2,
  XCircle,
  Package,
  ArrowUpDown,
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
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { AwbPrintDialog } from "@/components/shipping/awb-print-dialog";
import { PickupForm } from "@/components/shipping/pickup-form";
import {
  formatCurrency,
  formatRelativeDate,
  formatNovaOsId,
} from "@/lib/utils";
import { useShipments } from "@/lib/hooks/use-shipments";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ShipmentStatusCategory =
  | "new"
  | "in_progress"
  | "unclear_address"
  | "returns_on_way"
  | "awaiting_action"
  | "successful"
  | "unsuccessful"
  | "rejected_returns"
  | "fulfilled";

// ---------------------------------------------------------------------------
// Status category tabs configuration
// ---------------------------------------------------------------------------

const STATUS_CATEGORY_TABS: Array<{
  value: ShipmentStatusCategory | "all";
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "in_progress", label: "In Progress" },
  { value: "unclear_address", label: "Unclear Addresses" },
  { value: "returns_on_way", label: "Returns On Way" },
  { value: "awaiting_action", label: "Awaiting Action" },
  { value: "successful", label: "Successful" },
  { value: "unsuccessful", label: "Unsuccessful" },
  { value: "rejected_returns", label: "Rejected Returns" },
  { value: "fulfilled", label: "Fulfilled" },
];

const CATEGORY_DOT_COLORS: Record<string, string> = {
  new: "bg-gray-400",
  in_progress: "bg-blue-500",
  unclear_address: "bg-yellow-500",
  returns_on_way: "bg-orange-500",
  awaiting_action: "bg-amber-500",
  successful: "bg-green-500",
  unsuccessful: "bg-red-500",
  rejected_returns: "bg-red-700",
  fulfilled: "bg-emerald-500",
};

const STATUS_DOT_COLORS: Record<string, string> = {
  new: "bg-gray-400",
  heading_to_customer: "bg-blue-500",
  rescheduled: "bg-yellow-500",
  unclear_address: "bg-yellow-500",
  return_on_way: "bg-orange-500",
  awaiting_action: "bg-amber-500",
  delivered: "bg-green-500",
  delivery_failed: "bg-red-500",
  rejected_return: "bg-red-700",
  fulfilled: "bg-emerald-500",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-EG", {
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Small reusable bits
// ---------------------------------------------------------------------------

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        handleCopy();
      }}
      className="ml-1 inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
      title="Copy tracking number"
    >
      {copied ? (
        <Check className="h-3 w-3 text-green-500" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </button>
  );
}

function TypeBadge({ type }: { type: string }) {
  return (
    <Badge
      variant="outline"
      className={
        type === "return"
          ? "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400 text-[11px]"
          : "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400 text-[11px]"
      }
    >
      {type === "return" ? "Return" : "Deliver"}
    </Badge>
  );
}

function SizeBadge({ size }: { size: string }) {
  const map: Record<string, string> = {
    small: "S",
    medium: "M",
    large: "L",
  };
  return (
    <span className="inline-flex items-center justify-center h-5 w-5 rounded text-[10px] font-semibold bg-muted text-muted-foreground">
      {map[size] ?? size}
    </span>
  );
}

function CollectionMethodBadge({ method }: { method: string }) {
  const labels: Record<string, string> = {
    cod: "COD",
    paid_online: "Online",
    no_collection: "N/A",
  };
  const styles: Record<string, string> = {
    cod: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    paid_online: "bg-green-500/10 text-green-700 dark:text-green-400",
    no_collection: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${styles[method] ?? styles.no_collection}`}
    >
      {labels[method] ?? method}
    </span>
  );
}

function PaymentBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    paid: "bg-green-500/15 text-green-700 dark:text-green-400",
    pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
    not_applicable: "bg-muted text-muted-foreground",
  };
  const labels: Record<string, string> = {
    paid: "Paid",
    pending: "Pending",
    not_applicable: "N/A",
  };
  return (
    <Badge variant="outline" className={`border-transparent text-[11px] ${styles[status] ?? styles.not_applicable}`}>
      {labels[status] ?? status}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// CSV Export helper
// ---------------------------------------------------------------------------

function exportCsv(shipments: any[]) {
  const headers = [
    "Bosta ID",
    "NOS #",
    "Shopify",
    "Type",
    "Size",
    "Customer",
    "Phone",
    "City",
    "Zone",
    "Address",
    "Collection",
    "Method",
    "Fees",
    "Payment",
    "Status",
    "Category",
    "Attempts",
    "Est. Delivery",
    "Max Delivery",
    "Printed",
    "Created",
    "Last Update",
    "Tracking #",
  ];

  const rows = shipments.map((s) => [
    s.bostaOrderId,
    formatNovaOsId(s.novaOsNumber),
    s.shopifyOrderNumber,
    s.type,
    s.packageSize,
    s.customerName,
    s.customerPhone,
    s.customerCity,
    s.customerZone,
    s.customerAddress,
    s.collectionAmount,
    s.collectionMethod,
    s.flexShipFees,
    s.paymentStatus,
    s.status,
    s.statusCategory,
    `${s.attempts}/${s.maxAttempts}`,
    s.estimatedDelivery,
    s.maxDelivery,
    s.isPrinted ? "Yes" : "No",
    s.createdAt,
    s.lastUpdate,
    s.trackingNumber,
  ]);

  const csv = [headers, ...rows]
    .map((r) => r.map((v: any) => `"${String(v).replace(/"/g, '""')}"`).join(","))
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
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-lg" />
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-24" />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-28" />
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
  // State
  const [search, setSearch] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<
    ShipmentStatusCategory | "all"
  >("all");
  const [printFilter, setPrintFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [cityFilter, setCityFilter] = React.useState("all");
  const [paymentFilter, setPaymentFilter] = React.useState("all");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  // Build API params
  const params = React.useMemo(() => {
    const p: Record<string, string> = {
      page: "1",
      limit: "100",
    };
    if (activeTab !== "all") p.status = activeTab;
    return p;
  }, [activeTab]);

  // Fetch shipments from API
  const { data: response, isLoading, isError, error } = useShipments(params);

  const shipments: any[] = response?.data ?? [];

  // Derived data
  const cities = React.useMemo(() => {
    const set = new Set(shipments.map((s: any) => s.customerCity));
    return Array.from(set).filter(Boolean).sort();
  }, [shipments]);

  const categoryCounts = React.useMemo(() => {
    const c: Record<string, number> = { all: shipments.length };
    for (const s of shipments) {
      c[s.statusCategory] = (c[s.statusCategory] || 0) + 1;
    }
    return c;
  }, [shipments]);

  // Client-side filter pipeline (search, print, type, city, payment)
  const filtered = React.useMemo(() => {
    let result = [...shipments];

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          (s.bostaOrderId ?? "").toLowerCase().includes(q) ||
          (s.trackingNumber ?? "").toLowerCase().includes(q) ||
          (s.shopifyOrderNumber ?? "").toLowerCase().includes(q) ||
          formatNovaOsId(s.novaOsNumber).toLowerCase().includes(q) ||
          (s.customerName ?? "").toLowerCase().includes(q) ||
          (s.customerPhone ?? "").includes(q)
      );
    }

    // Print status
    if (printFilter === "printed") result = result.filter((s) => s.isPrinted);
    if (printFilter === "not_printed")
      result = result.filter((s) => !s.isPrinted);

    // Type
    if (typeFilter !== "all")
      result = result.filter((s) => s.type === typeFilter);

    // City
    if (cityFilter !== "all")
      result = result.filter((s) => s.customerCity === cityFilter);

    // Payment
    if (paymentFilter !== "all")
      result = result.filter((s) => s.paymentStatus === paymentFilter);

    // Sort by creation date desc
    result.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return result;
  }, [shipments, search, printFilter, typeFilter, cityFilter, paymentFilter]);

  const hasFilters =
    search !== "" ||
    activeTab !== "all" ||
    printFilter !== "all" ||
    typeFilter !== "all" ||
    cityFilter !== "all" ||
    paymentFilter !== "all";

  function clearFilters() {
    setSearch("");
    setActiveTab("all");
    setPrintFilter("all");
    setTypeFilter("all");
    setCityFilter("all");
    setPaymentFilter("all");
  }

  // Selection helpers
  const allSelected =
    filtered.length > 0 && selectedIds.size === filtered.length;
  const someSelected = selectedIds.size > 0 && !allSelected;

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedShipments = React.useMemo(
    () => shipments.filter((s) => selectedIds.has(s.id)),
    [shipments, selectedIds]
  );

  // Loading state
  if (isLoading) {
    return <ShippingLoadingSkeleton />;
  }

  // Error state
  if (isError) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shipping</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage shipments, print AWBs, and track deliveries
          </p>
        </div>
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="rounded-full bg-red-500/10 p-5 mb-4">
            <XCircle className="h-10 w-10 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold">Failed to load shipments</h3>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-sm leading-relaxed">
            {error instanceof Error ? error.message : "An unexpected error occurred. Please try again."}
          </p>
        </div>
      </div>
    );
  }

  // Stats for top bar
  const totalOrders = response?.total ?? shipments.length;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------------ */}
      {/* Header row                                                         */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shipping</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage shipments, print AWBs, and track deliveries
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCsv(filtered)}
            disabled={filtered.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <AwbPrintDialog shipments={shipments} />
          <PickupForm />
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Top stats bar                                                      */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="flex items-center gap-2 mr-4">
          <Package className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">
            {totalOrders} Total Orders
          </span>
        </div>
        <div className="h-4 w-px bg-border hidden sm:block" />
        {STATUS_CATEGORY_TABS.filter((t) => t.value !== "all").map((t) => {
          const count = categoryCounts[t.value] || 0;
          if (count === 0) return null;
          return (
            <button
              key={t.value}
              onClick={() => setActiveTab(t.value)}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent"
            >
              <span
                className={`h-2 w-2 rounded-full ${CATEGORY_DOT_COLORS[t.value] ?? "bg-gray-400"}`}
              />
              {t.label}: {count}
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Status category tabs                                               */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_CATEGORY_TABS.map((tab) => (
          <Button
            key={tab.value}
            variant={activeTab === tab.value ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab(tab.value)}
            className="gap-1.5 text-xs h-8"
          >
            {tab.label}
            <Badge
              variant="secondary"
              className={`text-[10px] px-1.5 min-w-[20px] justify-center ${
                activeTab === tab.value
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : ""
              }`}
            >
              {categoryCounts[tab.value] || 0}
            </Badge>
          </Button>
        ))}
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">
            <X className="h-3.5 w-3.5 mr-1" />
            Clear all
          </Button>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Filter row                                                         */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search ID, name, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        <Select value={printFilter} onValueChange={setPrintFilter}>
          <SelectTrigger className="w-[130px] h-9 text-xs">
            <SelectValue placeholder="Print status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Prints</SelectItem>
            <SelectItem value="printed">Printed</SelectItem>
            <SelectItem value="not_printed">Not Printed</SelectItem>
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[120px] h-9 text-xs">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="deliver">Deliver</SelectItem>
            <SelectItem value="return">Return</SelectItem>
          </SelectContent>
        </Select>

        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="w-[140px] h-9 text-xs">
            <SelectValue placeholder="City" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cities</SelectItem>
            {cities.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={paymentFilter} onValueChange={setPaymentFilter}>
          <SelectTrigger className="w-[130px] h-9 text-xs">
            <SelectValue placeholder="Payment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Payments</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="not_applicable">N/A</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Table or empty state                                               */}
      {/* ------------------------------------------------------------------ */}
      {shipments.length === 0 && !hasFilters ? (
        <EmptyState
          title="No shipments yet"
          description="Shipments will appear here once orders are synced with your shipping provider."
          icon={Truck}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No shipments found"
          description="Try adjusting your search or filters to find what you're looking for."
          action={
            hasFilters
              ? { label: "Clear filters", onClick: clearFilters }
              : undefined
          }
        />
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected}
                    // @ts-expect-error indeterminate is valid but types don't include it
                    indeterminate={someSelected}
                    onCheckedChange={toggleAll}
                  />
                </TableHead>
                <TableHead className="min-w-[160px]">IDs</TableHead>
                <TableHead className="min-w-[100px]">Type</TableHead>
                <TableHead className="min-w-[140px]">Customer</TableHead>
                <TableHead>City</TableHead>
                <TableHead className="min-w-[130px]">Collection</TableHead>
                <TableHead className="text-right">Fees</TableHead>
                <TableHead className="min-w-[140px]">Status</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="min-w-[120px]">Est. Delivery</TableHead>
                <TableHead className="w-16 text-center">Printed</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => {
                const collectionNum = parseFloat(s.collectionAmount);
                return (
                  <TableRow
                    key={s.id}
                    className={`cursor-pointer transition-colors ${selectedIds.has(s.id) ? "bg-accent/50" : ""}`}
                    onClick={() => toggleOne(s.id)}
                  >
                    {/* Checkbox */}
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(s.id)}
                        onCheckedChange={() => toggleOne(s.id)}
                      />
                    </TableCell>

                    {/* IDs (stacked) */}
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-sm font-mono">
                            {s.bostaOrderId}
                          </span>
                          <CopyButton text={s.bostaOrderId} />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatNovaOsId(s.novaOsNumber)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.shopifyOrderNumber}
                        </div>
                      </div>
                    </TableCell>

                    {/* Type + Size */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <TypeBadge type={s.type} />
                        <SizeBadge size={s.packageSize} />
                      </div>
                    </TableCell>

                    {/* Customer */}
                    <TableCell>
                      <div>
                        <div className="font-medium text-sm">
                          {s.customerName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.customerPhone}
                        </div>
                      </div>
                    </TableCell>

                    {/* City */}
                    <TableCell className="text-sm">{s.customerCity}</TableCell>

                    {/* Collection */}
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium">
                          {collectionNum > 0
                            ? formatCurrency(collectionNum)
                            : "-"}
                        </div>
                        <CollectionMethodBadge method={s.collectionMethod} />
                      </div>
                    </TableCell>

                    {/* Fees */}
                    <TableCell className="text-right text-sm">
                      {formatCurrency(parseFloat(s.flexShipFees))}
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full flex-shrink-0 ${STATUS_DOT_COLORS[s.status] ?? "bg-gray-400"}`}
                        />
                        <span className="text-sm">{statusLabel(s.status)}</span>
                      </div>
                    </TableCell>

                    {/* Attempts */}
                    <TableCell>
                      <span
                        className={`text-sm font-mono ${
                          s.attempts >= s.maxAttempts
                            ? "text-red-600 dark:text-red-400 font-semibold"
                            : ""
                        }`}
                      >
                        {s.attempts}/{s.maxAttempts}
                      </span>
                    </TableCell>

                    {/* Payment */}
                    <TableCell>
                      <PaymentBadge status={s.paymentStatus} />
                    </TableCell>

                    {/* Est. Delivery */}
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="text-sm">
                          {formatDate(s.estimatedDelivery)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          max {formatDate(s.maxDelivery)}
                        </div>
                      </div>
                    </TableCell>

                    {/* Printed */}
                    <TableCell className="text-center">
                      {s.isPrinted ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                      ) : (
                        <XCircle className="h-4 w-4 text-muted-foreground/50 mx-auto" />
                      )}
                    </TableCell>

                    {/* Created */}
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatRelativeDate(s.createdAt)}
                    </TableCell>

                    {/* Updated */}
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatRelativeDate(s.lastUpdate)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Floating bulk action bar                                           */}
      {/* ------------------------------------------------------------------ */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-xl animate-in slide-in-from-bottom-5">
          <span className="text-sm font-medium">
            {selectedIds.size} selected
          </span>
          <div className="h-4 w-px bg-border" />
          <AwbPrintDialog shipments={selectedShipments} />
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCsv(selectedShipments)}
          >
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedIds(new Set())}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
