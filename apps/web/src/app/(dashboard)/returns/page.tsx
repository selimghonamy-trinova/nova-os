"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  RotateCcw,
  DollarSign,
  Percent,
  Clock,
  ChevronDown,
  ChevronUp,
  ExternalLink,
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { KpiCard } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, cn } from "@/lib/utils";
import { mockReturns, mockOrders, type MockReturn } from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// Type badge styles
// ---------------------------------------------------------------------------

const typeStyles: Record<string, string> = {
  return:
    "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-transparent",
  exchange:
    "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  refund:
    "bg-red-500/15 text-red-700 dark:text-red-400 border-transparent",
};

// ---------------------------------------------------------------------------
// Status tabs config
// ---------------------------------------------------------------------------

const statusTabs = [
  { value: "all", label: "All" },
  { value: "requested", label: "Requested" },
  { value: "return_on_way", label: "Return On Way" },
  { value: "received", label: "Received" },
  { value: "inspected", label: "Inspected" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "refunded", label: "Refunded" },
  { value: "exchanged", label: "Exchanged" },
] as const;

// ---------------------------------------------------------------------------
// KPI helpers
// ---------------------------------------------------------------------------

function computeKpis() {
  const totalReturns = mockReturns.length;
  const totalRefunded = mockReturns
    .filter((r) => r.refundAmount)
    .reduce((sum, r) => sum + parseFloat(r.refundAmount!), 0);
  const returnRate =
    mockOrders.length > 0
      ? ((totalReturns / mockOrders.length) * 100).toFixed(1)
      : "0.0";

  // Average resolution time for resolved returns
  const resolved = mockReturns.filter((r) => r.resolvedAt);
  let avgResolutionDays = 0;
  if (resolved.length > 0) {
    const totalDays = resolved.reduce((sum, r) => {
      const requested = new Date(r.requestedAt).getTime();
      const resolvedAt = new Date(r.resolvedAt!).getTime();
      return sum + (resolvedAt - requested) / 86_400_000;
    }, 0);
    avgResolutionDays = totalDays / resolved.length;
  }

  return { totalReturns, totalRefunded, returnRate, avgResolutionDays };
}

// ---------------------------------------------------------------------------
// Timeline step component
// ---------------------------------------------------------------------------

const timelineSteps = [
  "requested",
  "return_on_way",
  "received",
  "inspected",
  "approved",
  "refunded",
] as const;

const timelineStepsExchange = [
  "requested",
  "return_on_way",
  "received",
  "inspected",
  "approved",
  "exchanged",
] as const;

function ReturnTimeline({ ret }: { ret: MockReturn }) {
  const steps =
    ret.type === "exchange" ? timelineStepsExchange : timelineSteps;

  // For rejected returns, show a different path
  const isRejected = ret.status === "rejected";

  const statusKey = isRejected ? "inspected" : ret.status;
  const currentIndex = (steps as readonly string[]).indexOf(statusKey);

  return (
    <div className="flex items-center gap-1 overflow-x-auto py-2">
      {steps.map((step, i) => {
        const isPast = i <= currentIndex;
        const isCurrent = i === currentIndex;
        const label = step.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

        return (
          <React.Fragment key={step}>
            <div className="flex flex-col items-center min-w-[80px]">
              <div
                className={cn(
                  "h-3 w-3 rounded-full border-2",
                  isPast
                    ? isCurrent
                      ? "bg-primary border-primary"
                      : "bg-primary/60 border-primary/60"
                    : "bg-muted border-muted-foreground/30"
                )}
              />
              <span
                className={cn(
                  "text-[10px] mt-1 text-center",
                  isPast ? "text-foreground font-medium" : "text-muted-foreground"
                )}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "h-0.5 flex-1 min-w-[20px]",
                  i < currentIndex ? "bg-primary/60" : "bg-muted"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
      {isRejected && (
        <>
          <div className="h-0.5 flex-1 min-w-[20px] bg-red-500/60" />
          <div className="flex flex-col items-center min-w-[80px]">
            <div className="h-3 w-3 rounded-full border-2 bg-red-500 border-red-500" />
            <span className="text-[10px] mt-1 text-center text-red-600 dark:text-red-400 font-medium">
              Rejected
            </span>
          </div>
        </>
      )}
    </div>
  );
}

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
  const router = useRouter();

  // Filters
  const [search, setSearch] = React.useState("");
  const [statusTab, setStatusTab] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [reasonFilter, setReasonFilter] = React.useState("all");

  // Expanded rows
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(
    new Set()
  );

  function toggleRow(id: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const hasFilters =
    search !== "" || typeFilter !== "all" || reasonFilter !== "all";

  function clearFilters() {
    setSearch("");
    setTypeFilter("all");
    setReasonFilter("all");
  }

  // Unique reasons for dropdown
  const reasons = React.useMemo(
    () => [...new Set(mockReturns.map((r) => r.reason))].sort(),
    []
  );

  // Status counts
  const statusCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: mockReturns.length };
    for (const ret of mockReturns) {
      counts[ret.status] = (counts[ret.status] || 0) + 1;
    }
    return counts;
  }, []);

  // Filter
  const filtered = React.useMemo(() => {
    let result = [...mockReturns];

    // Status tab
    if (statusTab !== "all") {
      result = result.filter((r) => r.status === statusTab);
    }

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (r) =>
          r.customerName.toLowerCase().includes(q) ||
          r.shopifyOrderNumber.includes(q) ||
          r.bostaTrackingNumber.toLowerCase().includes(q) ||
          (r.returnTrackingNumber?.toLowerCase().includes(q) ?? false)
      );
    }

    // Type
    if (typeFilter !== "all") {
      result = result.filter((r) => r.type === typeFilter);
    }

    // Reason
    if (reasonFilter !== "all") {
      result = result.filter((r) => r.reason === reasonFilter);
    }

    // Sort by requested date, newest first
    result.sort(
      (a, b) =>
        new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
    );

    return result;
  }, [search, statusTab, typeFilter, reasonFilter]);

  // KPIs
  const kpis = React.useMemo(() => computeKpis(), []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Returns & Exchanges
        </h1>
        <p className="text-muted-foreground">
          Track returns, exchanges, and refunds
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
          value={`${kpis.returnRate}%`}
          icon={Percent}
        />
        <KpiCard
          title="Avg Resolution Time"
          value={`${kpis.avgResolutionDays.toFixed(1)} days`}
          icon={Clock}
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
                {statusCounts[tab.value] || 0}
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
            placeholder="Search by customer, order number, or tracking..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="return">Return</SelectItem>
            <SelectItem value="exchange">Exchange</SelectItem>
            <SelectItem value="refund">Refund</SelectItem>
          </SelectContent>
        </Select>
        <Select value={reasonFilter} onValueChange={setReasonFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Reason" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Reasons</SelectItem>
            {reasons.map((reason) => (
              <SelectItem key={reason} value={reason}>
                {reason}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
          title="No returns found"
          description="Try adjusting your search or filter criteria."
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
                <TableHead className="w-[30px]" />
                <TableHead>IDs</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden sm:table-cell">Reason</TableHead>
                <TableHead className="hidden md:table-cell">Items</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right hidden sm:table-cell">
                  Refund
                </TableHead>
                <TableHead className="hidden lg:table-cell">
                  Return Tracking
                </TableHead>
                <TableHead className="hidden md:table-cell">Requested</TableHead>
                <TableHead className="hidden lg:table-cell">Resolved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((ret) => {
                const isExpanded = expandedRows.has(ret.id);
                return (
                  <React.Fragment key={ret.id}>
                    <TableRow
                      className="cursor-pointer"
                      onClick={() => toggleRow(ret.id)}
                    >
                      <TableCell className="w-[30px] px-2">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium">
                            NOS-{String(ret.novaOsNumber).padStart(4, "0")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            #{ret.shopifyOrderNumber}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-sm">
                        {ret.customerName}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs capitalize",
                            typeStyles[ret.type] || ""
                          )}
                        >
                          {ret.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm">
                        {ret.reason}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span
                          className="text-sm text-muted-foreground"
                          title={ret.items.map((i) => `${i.quantity}x ${i.title}`).join(", ")}
                        >
                          {ret.items.reduce((sum, i) => sum + i.quantity, 0)} item
                          {ret.items.reduce((sum, i) => sum + i.quantity, 0) !== 1
                            ? "s"
                            : ""}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={ret.status} />
                      </TableCell>
                      <TableCell className="text-right hidden sm:table-cell">
                        {ret.refundAmount
                          ? formatCurrency(ret.refundAmount)
                          : "—"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {ret.returnTrackingNumber || "—"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {formatDate(ret.requestedAt)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {ret.resolvedAt ? formatDate(ret.resolvedAt) : "—"}
                      </TableCell>
                    </TableRow>

                    {/* Expanded detail row */}
                    {isExpanded && (
                      <TableRow>
                        <TableCell colSpan={11} className="bg-muted/30 p-0">
                          <div className="p-4 space-y-4">
                            {/* Items list */}
                            <div>
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                                Items
                              </p>
                              <div className="grid gap-1">
                                {ret.items.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between text-sm"
                                  >
                                    <div>
                                      <span className="font-medium">
                                        {item.quantity}x{" "}
                                      </span>
                                      {item.title}
                                      <span className="text-muted-foreground ml-2">
                                        ({item.sku})
                                      </span>
                                    </div>
                                    <span className="font-medium">
                                      {formatCurrency(item.price)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <Separator />

                            {/* Timeline */}
                            <div>
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                                Timeline
                              </p>
                              <ReturnTimeline ret={ret} />
                            </div>

                            <Separator />

                            {/* Notes */}
                            {ret.notes && (
                              <div>
                                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                  Notes
                                </p>
                                <p className="text-sm">{ret.notes}</p>
                              </div>
                            )}

                            {/* Exchange order link */}
                            {ret.exchangeOrderId && (
                              <div>
                                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                  Exchange Order
                                </p>
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="h-auto p-0 text-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    router.push(
                                      `/orders/${ret.exchangeOrderId}`
                                    );
                                  }}
                                >
                                  View order{" "}
                                  <ExternalLink className="h-3 w-3 ml-1" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
