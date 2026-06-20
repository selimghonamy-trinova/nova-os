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
import {
  productsData,
  MOCK_PRODUCT_AD_ATTRIBUTION,
  type Product,
} from "@/lib/mock-data";
import { cn, formatCurrency } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface ProductWithCAC extends Product {
  attributedSpend: number | null;
  cac: number | null;
  roas: number | null;
}

function buildProductsWithCAC(): ProductWithCAC[] {
  return productsData.map((p) => {
    const attribution = MOCK_PRODUCT_AD_ATTRIBUTION.find((a) => a.productId === p.id);
    if (!attribution) {
      return { ...p, attributedSpend: null, cac: null, roas: null };
    }
    const cac =
      attribution.ordersWithProduct > 0
        ? attribution.attributedSpend / attribution.ordersWithProduct
        : null;
    const roas =
      attribution.attributedSpend > 0
        ? p.revenue / attribution.attributedSpend
        : null;
    return {
      ...p,
      attributedSpend: attribution.attributedSpend,
      cac,
      roas,
    };
  });
}

type SortKey = "unitsSold" | "revenue" | "cogs" | "grossMargin" | "returnRate" | "attributedSpend" | "cac" | "roas";

function marginColor(margin: number) {
  if (margin >= 40) return "text-green-600 dark:text-green-400";
  if (margin >= 20) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

function roasColor(roas: number) {
  if (roas >= 3) return "text-green-600 dark:text-green-400";
  if (roas >= 1) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProductsPage() {
  const [sortKey, setSortKey] = React.useState<SortKey>("unitsSold");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");

  const enrichedProducts = React.useMemo(() => buildProductsWithCAC(), []);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const sorted = [...enrichedProducts].sort((a, b) => {
    const aVal = a[sortKey] ?? -Infinity;
    const bVal = b[sortKey] ?? -Infinity;
    const diff = (aVal as number) - (bVal as number);
    return sortDir === "asc" ? diff : -diff;
  });

  // Top 3 by units sold
  const bestSellerIds = new Set(
    [...enrichedProducts]
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 3)
      .map((p) => p.id)
  );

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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Products</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <SortableHead label="Units Sold" column="unitsSold" />
                <SortableHead label="Revenue" column="revenue" />
                <SortableHead label="COGS" column="cogs" />
                <SortableHead label="Ad Spend" column="attributedSpend" />
                <SortableHead label="CAC" column="cac" />
                <SortableHead label="Gross Margin" column="grossMargin" />
                <SortableHead label="ROAS" column="roas" />
                <SortableHead label="Return Rate" column="returnRate" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {p.name}
                      {bestSellerIds.has(p.id) && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">
                          Best Seller
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{p.unitsSold}</TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(p.revenue)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(p.cogs)}
                  </TableCell>
                  <TableCell className="text-right">
                    {p.attributedSpend !== null ? (
                      formatCurrency(p.attributedSpend)
                    ) : (
                      <span className="text-muted-foreground">&mdash;</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {p.cac !== null ? (
                      formatCurrency(p.cac)
                    ) : (
                      <span className="text-muted-foreground">&mdash;</span>
                    )}
                  </TableCell>
                  <TableCell className={cn("text-right font-medium", marginColor(p.grossMargin))}>
                    {p.grossMargin.toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-right">
                    {p.roas !== null ? (
                      <span className={cn("font-medium", roasColor(p.roas))}>
                        {p.roas.toFixed(1)}x
                      </span>
                    ) : (
                      <span className="text-muted-foreground">&mdash;</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {p.returnRate.toFixed(1)}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
