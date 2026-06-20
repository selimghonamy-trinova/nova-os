"use client";

import * as React from "react";
import { ArrowUpDown } from "lucide-react";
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
import { productsData, type Product } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type SortKey = keyof Pick<Product, "unitsSold" | "revenue" | "cogs" | "grossMargin" | "returnRate">;

function marginColor(margin: number) {
  if (margin >= 40) return "text-green-600 dark:text-green-400";
  if (margin >= 20) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProductsPage() {
  const [sortKey, setSortKey] = React.useState<SortKey>("unitsSold");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const sorted = [...productsData].sort((a, b) => {
    const diff = a[sortKey] - b[sortKey];
    return sortDir === "asc" ? diff : -diff;
  });

  // Top 3 by units sold (original order)
  const bestSellerIds = new Set(
    [...productsData]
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
                <SortableHead label="Gross Margin" column="grossMargin" />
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
                    EGP {p.revenue.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    EGP {p.cogs.toLocaleString()}
                  </TableCell>
                  <TableCell className={cn("text-right font-medium", marginColor(p.grossMargin))}>
                    {p.grossMargin.toFixed(1)}%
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
