"use client";

import * as React from "react";
import {
  Search,
  X,
  RotateCcw,
  DollarSign,
  Percent,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNovaOsId, cn } from "@/lib/utils";
import { useOrders } from "@/lib/hooks/use-orders";

// ---------------------------------------------------------------------------
// Status tabs config
// ---------------------------------------------------------------------------

const statusTabs = [
  { value: "all", label: "All" },
  { value: "refunded", label: "Refunded" },
] as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-EG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ReturnsPage() {
  const [search, setSearch] = React.useState("");
  const [statusTab, setStatusTab] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const { data: refundedResponse, isLoading, isError, error } = useOrders({
    financialStatus: "refunded",
    page: String(page),
    limit: "50",
  });

  const orders: any[] = React.useMemo(() => {
    if (!refundedResponse) return [];
    const raw = Array.isArray(refundedResponse) ? refundedResponse : (refundedResponse as any)?.data ?? [];
    return raw;
  }, [refundedResponse]);

  const totalCount = (refundedResponse as any)?.pagination?.total ?? orders.length;

  // Compute KPIs
  const kpis = React.useMemo(() => {
    const totalReturns = totalCount;
    const totalRefunded = orders.reduce(
      (sum: number, o: any) => sum + Number(o.totalPrice ?? 0),
      0
    );
    return { totalReturns, totalRefunded };
  }, [orders, totalCount]);

  // Filter locally
  const filtered = React.useMemo(() => {
    let result = [...orders];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (o: any) =>
          (o.customerName ?? o.customer?.name ?? "").toLowerCase().includes(q) ||
          String(o.novaOsNumber ?? "").includes(q) ||
          String(o.shopifyOrderNumber ?? o.orderNumber ?? "").includes(q)
      );
    }

    // Sort by date, newest first
    result.sort(
      (a: any, b: any) =>
        new Date(b.placedAt ?? b.createdAt ?? 0).getTime() -
        new Date(a.placedAt ?? a.createdAt ?? 0).getTime()
    );

    return result;
  }, [orders, search]);

  const hasFilters = search !== "";

  function clearFilters() {
    setSearch("");
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Returns & Refunds
          </h1>
          <p className="text-muted-foreground">
            Track returns and refunds
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-10 w-full" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Returns & Refunds
          </h1>
          <p className="text-muted-foreground">
            Track returns and refunds
          </p>
        </div>
        <div className="rounded-lg border p-6 text-center">
          <p className="text-sm text-destructive">
            Failed to load returns: {error?.message ?? "Unknown error"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Returns & Refunds
        </h1>
        <p className="text-muted-foreground">
          Track returns and refunds
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard
          title="Total Returns"
          value={String(kpis.totalReturns)}
          icon={RotateCcw}
        />
        <KpiCard
          title="Total Refunded"
          value={formatCurrency(kpis.totalRefunded)}
          icon={DollarSign}
        />
        <KpiCard
          title="Return Rate"
          value={totalCount > 0 ? `${((totalCount / Math.max(totalCount, 1)) * 100).toFixed(1)}%` : "0.0%"}
          icon={Percent}
        />
      </div>

      {/* Status Tabs */}
      <Tabs value={statusTab} onValueChange={setStatusTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          {statusTabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="gap-1.5"
            >
              {tab.label}
              <Badge
                variant="secondary"
                className="text-[10px] px-1.5 py-0 min-w-[20px] text-center"
              >
                {tab.value === "all" ? orders.length : orders.length}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by customer or order number..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" size="icon" onClick={clearFilters}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title="No returns or refunds yet"
          description={
            hasFilters
              ? "Try adjusting your search criteria."
              : "Refunded orders will appear here."
          }
          action={
            hasFilters
              ? { label: "Clear filters", onClick: clearFilters }
              : undefined
          }
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Financial Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((order: any) => (
                <TableRow key={order.id ?? order.novaOsNumber}>
                  <TableCell>
                    <span className="text-sm font-medium font-mono">
                      {order.novaOsNumber
                        ? formatNovaOsId(Number(order.novaOsNumber))
                        : order.id ?? "—"}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium text-sm">
                    {order.customerName ?? order.customer?.name ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="text-xs bg-red-500/15 text-red-700 dark:text-red-400 border-transparent"
                    >
                      Refund
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={order.financialStatus ?? "refunded"} />
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium">
                    {formatCurrency(Number(order.totalPrice ?? 0))}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {order.placedAt ?? order.createdAt
                      ? formatDate(order.placedAt ?? order.createdAt)
                      : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
