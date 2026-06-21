"use client";

import * as React from "react";
import { ArrowUpDown, Info } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { useAnalyticsProducts } from "@/lib/hooks/use-analytics";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProductRow {
  title: string;
  sku: string;
  unitsSold: number;
  revenue: number;
  orderCount: number;
}

type SortKey = "unitsSold" | "revenue" | "orderCount";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProductsPage() {
  const [sortKey, setSortKey] = React.useState<SortKey>("unitsSold");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");

  // Default date range: last 30 days
  const dateParams = React.useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return {
      from: from.toISOString().split("T")[0],
      to: to.toISOString().split("T")[0],
    };
  }, []);

  const { data, isLoading, error } = useAnalyticsProducts(dateParams);

  const products: ProductRow[] = React.useMemo(() => {
    if (!data?.data) return [];
    return (data.data as any[]).map((p: any) => ({
      title: p.title,
      sku: p.sku,
      unitsSold: Number(p.unitsSold),
      revenue: Number(p.revenue),
      orderCount: Number(p.orderCount),
    }));
  }, [data]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const sorted = React.useMemo(() => {
    return [...products].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDir === "asc" ? diff : -diff;
    });
  }, [products, sortKey, sortDir]);

  // Top 3 by units sold
  const bestSellerSkus = React.useMemo(() => {
    return new Set(
      [...products]
        .sort((a, b) => b.unitsSold - a.unitsSold)
        .slice(0, 3)
        .map((p) => p.sku)
    );
  }, [products]);

  function SortableHead({ label, column }: { label: string; column: SortKey }) {
    return (
      <TableHead
        className="cursor-pointer select-none text-right"
        onClick={() => toggleSort(column)}
      >
        <span className="inline-flex items-center gap-1">
          {label}
          <ArrowUpDown className={cn("h-3.5 w-3.5", sortKey === column ? "text-foreground" : "text-muted-foreground/40")} />
        </span>
      </TableHead>
    );
  }

  function NonSortableHead({ label }: { label: string }) {
    return (
      <TableHead className="text-right">
        <span className="text-muted-foreground/60">{label}</span>
      </TableHead>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Product Performance</h1>

      {/* CAC info banner */}
      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/30">
        <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800 dark:text-blue-300">
          <p className="font-medium">CAC Attribution</p>
          <p className="mt-0.5 text-blue-700 dark:text-blue-400">
            CAC and attributed ad spend are calculated from campaign-to-product mappings configured in{" "}
            <span className="font-medium">Settings &gt; Integrations &gt; Campaign Mapping</span>.
            Products without mappings show &ldquo;&mdash;&rdquo;.
          </p>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">All Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <Card>
          <CardContent className="py-10">
            <EmptyState
              title="Failed to load products"
              description={error.message || "Something went wrong. Please try again."}
            />
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !error && products.length === 0 && (
        <Card>
          <CardContent className="py-10">
            <EmptyState
              title="No product data"
              description="No product performance data is available for the selected date range."
            />
          </CardContent>
        </Card>
      )}

      {/* Data table */}
      {!isLoading && !error && products.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">All Products</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <SortableHead label="Units Sold" column="unitsSold" />
                  <SortableHead label="Revenue" column="revenue" />
                  <SortableHead label="Order Count" column="orderCount" />
                  <NonSortableHead label="COGS" />
                  <NonSortableHead label="Ad Spend" />
                  <NonSortableHead label="CAC" />
                  <NonSortableHead label="Gross Margin" />
                  <NonSortableHead label="ROAS" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((p, idx) => (
                  <TableRow key={`${p.sku}-${idx}`}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2">
                        {p.title}
                        {bestSellerSkus.has(p.sku) && (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">
                            Best Seller
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {p.sku}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNumber(p.unitsSold)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(p.revenue)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNumber(p.orderCount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-muted-foreground">&mdash;</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-muted-foreground">&mdash;</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-muted-foreground">&mdash;</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-muted-foreground">&mdash;</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-muted-foreground">&mdash;</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
