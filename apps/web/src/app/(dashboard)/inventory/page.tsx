"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search, LayoutGrid, List, ChevronLeft, ChevronRight,
  Package, Tag, Archive, Eye,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import { useProducts } from "@/lib/hooks/use-products";

function productGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const h1 = Math.abs(hash % 360);
  const h2 = (h1 + 40) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 60%, 65%), hsl(${h2}, 50%, 50%))`;
}

type SortOption = "title_asc" | "created";

export default function InventoryPage() {
  const router = useRouter();
  const [view, setView] = React.useState<"grid" | "table">("grid");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sort, setSort] = React.useState<SortOption>("title_asc");
  const [page, setPage] = React.useState(1);
  const limit = 20;

  React.useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => { setPage(1); }, [statusFilter]);

  const params = React.useMemo(() => {
    const p: Record<string, string> = { page: String(page), limit: String(limit) };
    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter !== "all") p.status = statusFilter;
    return p;
  }, [page, debouncedSearch, statusFilter]);

  const { data, isLoading, isError } = useProducts(params);
  const products = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const totalPages = Number(data?.totalPages ?? 1);

  const sortedProducts = React.useMemo(() => {
    const sorted = [...products];
    if (sort === "title_asc") sorted.sort((a: any, b: any) => (a.title ?? "").localeCompare(b.title ?? ""));
    return sorted;
  }, [products, sort]);

  // Status counts
  const statusCounts = React.useMemo(() => {
    const c = { active: 0, draft: 0, archived: 0 };
    for (const p of products) {
      if (p.status in c) c[p.status as keyof typeof c]++;
    }
    return c;
  }, [products]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-10 w-24" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-48 w-full rounded-none" />
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
        <EmptyState title="Failed to load products" description="Something went wrong while fetching your inventory." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <span className="text-sm text-muted-foreground">{total} product{total !== 1 ? "s" : ""}</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Status pills */}
          <div className="hidden sm:flex items-center gap-1.5 mr-2">
            <Badge variant="outline" className="gap-1 text-xs border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400">
              <Eye className="h-3 w-3" /> Active: {statusCounts.active}
            </Badge>
            <Badge variant="outline" className="gap-1 text-xs border-yellow-500/30 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
              <Tag className="h-3 w-3" /> Draft: {statusCounts.draft}
            </Badge>
            {statusCounts.archived > 0 && (
              <Badge variant="outline" className="gap-1 text-xs border-gray-500/30 bg-gray-500/10 text-gray-700 dark:text-gray-400">
                <Archive className="h-3 w-3" /> Archived: {statusCounts.archived}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1 rounded-md border p-1">
            <Button variant={view === "grid" ? "default" : "ghost"} size="sm" onClick={() => setView("grid")} className="h-8 px-2">
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button variant={view === "table" ? "default" : "ghost"} size="sm" onClick={() => setView("table")} className="h-8 px-2">
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
          <SelectTrigger className="w-[170px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="title_asc">Title A-Z</SelectItem>
            <SelectItem value="created">Created Date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {sortedProducts.length === 0 ? (
        <EmptyState title="No products found" description="Try adjusting your search or filters." />
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {sortedProducts.map((product: any) => (
            <Card
              key={product.id}
              className="cursor-pointer hover:shadow-md transition-shadow overflow-hidden group"
              onClick={() => router.push(`/inventory/${product.id}`)}
            >
              {product.imageUrl ? (
                <div className="relative h-48 w-full overflow-hidden bg-muted">
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2 right-2">
                    <StatusBadge status={product.status} />
                  </div>
                </div>
              ) : (
                <div className="relative h-48 w-full" style={{ background: productGradient(product.title) }}>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Package className="h-12 w-12 text-white/30" />
                  </div>
                  <div className="absolute top-2 right-2">
                    <StatusBadge status={product.status} />
                  </div>
                </div>
              )}
              <CardContent className="p-4 space-y-2">
                <h3 className="font-medium text-sm leading-tight line-clamp-2">{product.title}</h3>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{product.vendor || "No vendor"}</p>
                  {product.productType && (
                    <Badge variant="secondary" className="text-[10px]">{product.productType}</Badge>
                  )}
                </div>
                {product.tags && (
                  <div className="flex flex-wrap gap-1">
                    {product.tags.split(",").slice(0, 3).map((tag: string) => (
                      <span key={tag.trim()} className="text-[10px] bg-muted px-1.5 py-0.5 rounded">
                        {tag.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16"></TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Tags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedProducts.map((product: any) => (
                <TableRow key={product.id} className="cursor-pointer" onClick={() => router.push(`/inventory/${product.id}`)}>
                  <TableCell>
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : (
                      <div className="h-10 w-10 rounded flex items-center justify-center" style={{ background: productGradient(product.title) }}>
                        <Package className="h-4 w-4 text-white/50" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{product.title}</TableCell>
                  <TableCell><StatusBadge status={product.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{product.vendor || "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{product.productType || "-"}</TableCell>
                  <TableCell>
                    {product.tags ? (
                      <div className="flex flex-wrap gap-1">
                        {product.tags.split(",").slice(0, 2).map((t: string) => (
                          <span key={t.trim()} className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{t.trim()}</span>
                        ))}
                      </div>
                    ) : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">Page {page} of {totalPages}</p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
