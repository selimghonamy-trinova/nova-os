"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, Users, Repeat, DollarSign, ShoppingCart } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/common/kpi-card";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, cn } from "@/lib/utils";
import { useCustomers } from "@/lib/hooks/use-customers";

// ---------------------------------------------------------------------------
// Tag styling
// ---------------------------------------------------------------------------

const tagStyles: Record<string, string> = {
  VIP: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-transparent",
  Repeat: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  "High Value": "bg-green-500/15 text-green-700 dark:text-green-400 border-transparent",
  New: "bg-muted text-muted-foreground border-transparent",
};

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

const PAGE_SIZE = 25;

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CustomersPage() {
  const router = useRouter();

  // Filters
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page when filters change
  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const hasFilters = search !== "" || tagFilter !== "all";

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setTagFilter("all");
    setPage(1);
  }

  // Build API params
  const params: Record<string, string> = {
    page: String(page),
    limit: String(PAGE_SIZE),
  };
  if (debouncedSearch) params.search = debouncedSearch;

  const { data, isLoading, error } = useCustomers(params);

  const customers = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  // Client-side tag filter (applied on top of server results)
  const filtered = React.useMemo(() => {
    if (tagFilter === "all") return customers;
    return customers.filter((c: any) => c.tags?.includes(tagFilter));
  }, [customers, tagFilter]);

  // KPI helpers — computed from current page data
  const kpis = React.useMemo(() => {
    if (filtered.length === 0) {
      return { total, repeatRate: "0.0", avgLifetimeValue: 0, avgOrderValue: 0 };
    }
    const repeatCount = filtered.filter((c: any) => c.totalOrders > 1).length;
    const repeatRate = filtered.length > 0
      ? ((repeatCount / filtered.length) * 100).toFixed(1)
      : "0.0";
    const totalSpent = filtered.reduce(
      (sum: number, c: any) => sum + parseFloat(c.totalSpent || "0"),
      0
    );
    const avgLifetimeValue = filtered.length > 0 ? totalSpent / filtered.length : 0;
    const avgOrderValue = filtered.length > 0
      ? filtered.reduce(
          (sum: number, c: any) => sum + parseFloat(c.avgOrderValue || "0"),
          0
        ) / filtered.length
      : 0;
    return { total, repeatRate, avgLifetimeValue, avgOrderValue };
  }, [filtered, total]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
        <p className="text-muted-foreground">
          Manage your customer base and view order history
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Customers"
          value={isLoading ? "—" : String(kpis.total)}
          icon={Users}
        />
        <KpiCard
          title="Repeat Rate"
          value={isLoading ? "—" : `${kpis.repeatRate}%`}
          icon={Repeat}
        />
        <KpiCard
          title="Avg Lifetime Value"
          value={isLoading ? "—" : formatCurrency(kpis.avgLifetimeValue)}
          icon={DollarSign}
        />
        <KpiCard
          title="Avg Order Value"
          value={isLoading ? "—" : formatCurrency(kpis.avgOrderValue)}
          icon={ShoppingCart}
        />
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or phone..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={tagFilter}
          onValueChange={(v) => {
            setTagFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="Tag" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tags</SelectItem>
            <SelectItem value="VIP">VIP</SelectItem>
            <SelectItem value="Repeat">Repeat</SelectItem>
            <SelectItem value="High Value">High Value</SelectItem>
            <SelectItem value="New">New</SelectItem>
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-4 w-4 mr-1" />
            Clear filters
          </Button>
        )}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Contact</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right hidden sm:table-cell">Total Spent</TableHead>
                <TableHead className="text-right hidden lg:table-cell">Avg Order</TableHead>
                <TableHead className="hidden lg:table-cell">Last Order</TableHead>
                <TableHead className="hidden md:table-cell">Tags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 10 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-8 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-10 ml-auto" /></TableCell>
                  <TableCell className="hidden sm:table-cell"><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-16" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <EmptyState
          title="Failed to load customers"
          description={error.message || "Could not connect to the API. Is the backend running?"}
        />
      )}

      {/* Empty state */}
      {!isLoading && !error && filtered.length === 0 && (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Try adjusting your search or filter criteria."
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : undefined}
        />
      )}

      {/* Data table */}
      {!isLoading && !error && filtered.length > 0 && (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Total Spent</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Avg Order</TableHead>
                  <TableHead className="hidden lg:table-cell">Last Order</TableHead>
                  <TableHead className="hidden md:table-cell">Tags</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((customer: any) => (
                  <TableRow
                    key={customer.email}
                    className="cursor-pointer"
                    onClick={() =>
                      router.push(
                        `/customers/${encodeURIComponent(customer.email)}`
                      )
                    }
                  >
                    <TableCell>
                      <span className="font-medium">{customer.name}</span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="space-y-0.5">
                        <p className="text-xs text-muted-foreground truncate max-w-[180px]">
                          {customer.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {customer.phone}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {customer.totalOrders}
                    </TableCell>
                    <TableCell className="text-right hidden sm:table-cell">
                      {formatCurrency(customer.totalSpent)}
                    </TableCell>
                    <TableCell className="text-right hidden lg:table-cell">
                      {formatCurrency(customer.avgOrderValue)}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground text-sm">
                      {customer.lastOrderDate
                        ? formatDate(customer.lastOrderDate)
                        : "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {(customer.tags ?? []).map((tag: string) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className={cn(
                              "text-[10px] px-1.5 py-0",
                              tagStyles[tag] || ""
                            )}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages} ({total} customers)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
