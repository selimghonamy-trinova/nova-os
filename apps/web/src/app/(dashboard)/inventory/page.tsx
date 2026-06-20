"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, LayoutGrid, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { mockProducts, type MockProduct } from "@/lib/mock-data";

// Generate a deterministic gradient from a product name
function productGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash % 360);
  const h2 = (h1 + 40) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 60%, 65%), hsl(${h2}, 50%, 50%))`;
}

function totalStock(product: MockProduct): number {
  return product.variants.reduce((sum, v) => sum + v.inventoryQuantity, 0);
}

function priceRange(product: MockProduct): [number, number] {
  const prices = product.variants.map((v) => parseFloat(v.price));
  return [Math.min(...prices), Math.max(...prices)];
}

function stockColor(qty: number): string {
  if (qty === 0) return "text-red-600 dark:text-red-400";
  if (qty <= 10) return "text-yellow-600 dark:text-yellow-400";
  return "text-green-600 dark:text-green-400";
}

function stockBg(qty: number): string {
  if (qty === 0) return "bg-red-500/15";
  if (qty <= 10) return "bg-yellow-500/15";
  return "bg-green-500/15";
}

type SortOption = "title_asc" | "created" | "stock";

function sortProducts(products: MockProduct[], sort: SortOption): MockProduct[] {
  const sorted = [...products];
  switch (sort) {
    case "title_asc":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "stock":
      return sorted.sort((a, b) => totalStock(a) - totalStock(b));
    case "created":
    default:
      return sorted;
  }
}

export default function InventoryPage() {
  const router = useRouter();
  const [view, setView] = React.useState<"grid" | "table">("grid");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sort, setSort] = React.useState<SortOption>("title_asc");

  const filtered = React.useMemo(() => {
    let result = [...mockProducts];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    }

    if (statusFilter !== "all") {
      result = result.filter((p) => p.status === statusFilter);
    }

    return sortProducts(result, sort);
  }, [search, statusFilter, sort]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
        <div className="flex items-center gap-1 rounded-md border p-1">
          <Button
            variant={view === "grid" ? "default" : "ghost"}
            size="sm"
            onClick={() => setView("grid")}
            className="h-8 px-2"
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={view === "table" ? "default" : "ghost"}
            size="sm"
            onClick={() => setView("table")}
            className="h-8 px-2"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search products or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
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
            <SelectItem value="stock">Stock Level</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Try adjusting your search or filters."
        />
      ) : view === "grid" ? (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((product) => {
            const stock = totalStock(product);
            const [minPrice, maxPrice] = priceRange(product);

            return (
              <Card
                key={product.id}
                className="cursor-pointer hover:shadow-md transition-shadow overflow-hidden"
                onClick={() => router.push(`/inventory/${product.id}`)}
              >
                {/* Image placeholder */}
                <div
                  className="h-40 w-full"
                  style={{ background: productGradient(product.title) }}
                />
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-sm leading-tight line-clamp-2">
                      {product.title}
                    </h3>
                    <StatusBadge status={product.status} />
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {product.variants.length} variant{product.variants.length !== 1 ? "s" : ""}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {minPrice === maxPrice
                        ? formatCurrency(minPrice)
                        : `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice)}`}
                    </span>
                    <span
                      className={cn(
                        "font-medium text-xs px-2 py-0.5 rounded-full",
                        stockBg(stock),
                        stockColor(stock)
                      )}
                    >
                      {stock} in stock
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">Total COGS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((product) =>
                product.variants.map((variant, vIdx) => {
                  const costEntry = variant.costInputs?.[variant.costInputs.length - 1];
                  const totalCogs = costEntry
                    ? (
                        parseFloat(costEntry.unitCost) +
                        parseFloat(costEntry.shippingCost) +
                        parseFloat(costEntry.packagingCost)
                      ) * variant.inventoryQuantity
                    : 0;

                  return (
                    <TableRow
                      key={variant.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/inventory/${product.id}`)}
                    >
                      {vIdx === 0 ? (
                        <TableCell
                          className="font-medium"
                          rowSpan={product.variants.length}
                        >
                          <div className="flex items-center gap-2">
                            <span>{product.title}</span>
                            <StatusBadge status={product.status} />
                          </div>
                        </TableCell>
                      ) : null}
                      <TableCell>{variant.title}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {variant.sku}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(variant.price)}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={cn(
                            "font-medium text-xs px-2 py-0.5 rounded-full",
                            stockBg(variant.inventoryQuantity),
                            stockColor(variant.inventoryQuantity)
                          )}
                        >
                          {variant.inventoryQuantity}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatCurrency(totalCogs)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
