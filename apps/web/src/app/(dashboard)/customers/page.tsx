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
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/common/kpi-card";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, cn } from "@/lib/utils";
import { mockCustomers } from "@/lib/mock-data";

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
// KPI helpers
// ---------------------------------------------------------------------------

function computeKpis() {
  const total = mockCustomers.length;
  const repeatCount = mockCustomers.filter((c) => c.totalOrders > 1).length;
  const repeatRate = total > 0 ? ((repeatCount / total) * 100).toFixed(1) : "0.0";
  const totalSpent = mockCustomers.reduce((sum, c) => sum + parseFloat(c.totalSpent), 0);
  const avgLifetimeValue = total > 0 ? totalSpent / total : 0;
  const avgOrderValue =
    total > 0
      ? mockCustomers.reduce((sum, c) => sum + parseFloat(c.avgOrderValue), 0) / total
      : 0;
  return { total, repeatRate, avgLifetimeValue, avgOrderValue };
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

const PAGE_SIZE = 10;

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CustomersPage() {
  const router = useRouter();

  // Filters
  const [search, setSearch] = React.useState("");
  const [cityFilter, setCityFilter] = React.useState("all");
  const [tagFilter, setTagFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState("last_order");
  const [page, setPage] = React.useState(1);

  const hasFilters =
    search !== "" || cityFilter !== "all" || tagFilter !== "all";

  function clearFilters() {
    setSearch("");
    setCityFilter("all");
    setTagFilter("all");
    setSortBy("last_order");
    setPage(1);
  }

  // Unique cities for the dropdown
  const cities = React.useMemo(
    () => [...new Set(mockCustomers.map((c) => c.city))].sort(),
    []
  );

  // Filter and sort
  const filtered = React.useMemo(() => {
    let result = [...mockCustomers];

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.includes(q)
      );
    }

    // City
    if (cityFilter !== "all") {
      result = result.filter((c) => c.city === cityFilter);
    }

    // Tag
    if (tagFilter !== "all") {
      result = result.filter((c) => c.tags.includes(tagFilter));
    }

    // Sort
    switch (sortBy) {
      case "total_spent":
        result.sort((a, b) => parseFloat(b.totalSpent) - parseFloat(a.totalSpent));
        break;
      case "order_count":
        result.sort((a, b) => b.totalOrders - a.totalOrders);
        break;
      case "last_order":
      default:
        result.sort(
          (a, b) =>
            new Date(b.lastOrderDate).getTime() -
            new Date(a.lastOrderDate).getTime()
        );
        break;
    }

    return result;
  }, [search, cityFilter, tagFilter, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // KPIs
  const kpis = React.useMemo(() => computeKpis(), []);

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
          value={String(kpis.total)}
          icon={Users}
        />
        <KpiCard
          title="Repeat Rate"
          value={`${kpis.repeatRate}%`}
          icon={Repeat}
        />
        <KpiCard
          title="Avg Lifetime Value"
          value={formatCurrency(kpis.avgLifetimeValue)}
          icon={DollarSign}
        />
        <KpiCard
          title="Avg Order Value"
          value={formatCurrency(kpis.avgOrderValue)}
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
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={cityFilter}
          onValueChange={(v) => {
            setCityFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="City" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cities</SelectItem>
            {cities.map((city) => (
              <SelectItem key={city} value={city}>
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="last_order">Last Order Date</SelectItem>
            <SelectItem value="total_spent">Total Spent</SelectItem>
            <SelectItem value="order_count">Order Count</SelectItem>
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="icon" onClick={clearFilters}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Table */}
      {paginated.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Try adjusting your search or filter criteria."
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : undefined}
        />
      ) : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead className="hidden sm:table-cell">City</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Total Spent</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Avg Order</TableHead>
                  <TableHead className="hidden lg:table-cell">Last Order</TableHead>
                  <TableHead className="hidden md:table-cell">Tags</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Return Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((customer) => {
                  const returnRate = parseFloat(customer.returnRate);
                  return (
                    <TableRow
                      key={customer.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/customers/${customer.id}`)}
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
                      <TableCell className="hidden sm:table-cell">
                        {customer.city}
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
                        {formatDate(customer.lastOrderDate)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {customer.tags.map((tag) => (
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
                      <TableCell
                        className={cn(
                          "text-right hidden lg:table-cell",
                          returnRate > 10
                            ? "text-red-600 dark:text-red-400 font-medium"
                            : "text-muted-foreground"
                        )}
                      >
                        {customer.returnRate}%
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
                {filtered.length} customers
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === totalPages}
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
