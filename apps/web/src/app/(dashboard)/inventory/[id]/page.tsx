"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronRight, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CostInputForm } from "@/components/inventory/cost-input-form";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useProduct } from "@/lib/hooks/use-products";

type Variant = {
  id: string;
  title: string;
  sku: string;
  price: string;
  compareAtPrice: string | null;
  inventoryQuantity: number;
  barcode: string | null;
};

type CostEntry = {
  unitCost: string;
  shippingCost: string;
  packagingCost: string;
  effectiveDate: string;
};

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

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const { data: product, isLoading, isError } = useProduct(params.id);

  const [expandedVariants, setExpandedVariants] = React.useState<Set<string>>(
    new Set()
  );
  const [addingCostFor, setAddingCostFor] = React.useState<string | null>(null);
  const [localCosts, setLocalCosts] = React.useState<
    Record<string, CostEntry[]>
  >({});

  function toggleVariant(variantId: string) {
    setExpandedVariants((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) {
        next.delete(variantId);
      } else {
        next.add(variantId);
      }
      return next;
    });
  }

  function getVariantCosts(variantId: string): CostEntry[] {
    // costInputs are at the product level, not per-variant.
    // Show product-level cost inputs when expanding any variant,
    // plus any locally-added entries for this variant.
    const productCosts: CostEntry[] = product?.costInputs ?? [];
    const extra = localCosts[variantId] || [];
    return [...productCosts, ...extra];
  }

  function handleSaveCost(variantId: string, entry: CostEntry) {
    setLocalCosts((prev) => ({
      ...prev,
      [variantId]: [...(prev[variantId] || []), entry],
    }));
    setAddingCostFor(null);
  }

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-40" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <div className="flex gap-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-32" />
          </div>
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="space-y-4">
        <Link href="/inventory">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Inventory
          </Button>
        </Link>
        <EmptyState
          title="Failed to load product"
          description="Something went wrong while fetching this product. Please try again later."
        />
      </div>
    );
  }

  // Not found
  if (!product) {
    return (
      <div className="space-y-4">
        <Link href="/inventory">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Inventory
          </Button>
        </Link>
        <EmptyState
          title="Product not found"
          description="This product does not exist."
        />
      </div>
    );
  }

  const variants: Variant[] = product.variants ?? [];

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link href="/inventory">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Inventory
        </Button>
      </Link>

      {/* Product header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">
            {product.title}
          </h1>
          <StatusBadge status={product.status} />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span>
            Vendor: <span className="text-foreground">{product.vendor || "-"}</span>
          </span>
          <span>
            Type:{" "}
            <span className="text-foreground">{product.productType || "-"}</span>
          </span>
        </div>
      </div>

      {/* Variants */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Variants
            <Badge variant="secondary" className="ml-2 text-xs">
              {variants.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {variants.length === 0 ? (
            <EmptyState
              title="No variants"
              description="This product has no variants."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Compare At</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {variants.map((variant) => {
                    const isExpanded = expandedVariants.has(variant.id);
                    const costs = getVariantCosts(variant.id);
                    const isAdding = addingCostFor === variant.id;
                    const stock = Number(variant.inventoryQuantity);

                    return (
                      <React.Fragment key={variant.id}>
                        {/* Variant row */}
                        <TableRow
                          className="cursor-pointer"
                          onClick={() => toggleVariant(variant.id)}
                        >
                          <TableCell className="w-8">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            {variant.title}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {variant.sku || "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(variant.price)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {variant.compareAtPrice
                              ? formatCurrency(variant.compareAtPrice)
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <span
                              className={cn(
                                "font-medium text-xs px-2 py-0.5 rounded-full",
                                stockBg(stock),
                                stockColor(stock)
                              )}
                            >
                              {stock}
                            </span>
                          </TableCell>
                        </TableRow>

                        {/* Expanded cost details */}
                        {isExpanded && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={6} className="p-0">
                              <div className="px-6 py-4 space-y-3">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-sm font-medium">
                                    Cost History
                                  </h4>
                                  {costs.length > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                      Total COGS per unit:{" "}
                                      <span className="font-medium text-foreground">
                                        {formatCurrency(
                                          Number(
                                            costs[costs.length - 1].unitCost
                                          ) +
                                            Number(
                                              costs[costs.length - 1]
                                                .shippingCost
                                            ) +
                                            Number(
                                              costs[costs.length - 1]
                                                .packagingCost
                                            )
                                        )}
                                      </span>
                                    </p>
                                  )}
                                </div>
                                <div className="rounded-md border">
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="border-b text-left text-muted-foreground">
                                        <th className="px-3 py-2 font-medium">
                                          Unit Cost
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                          Shipping
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                          Packaging
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                          Effective Date
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                          Total COGS
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {costs.length === 0 && !isAdding && (
                                        <tr>
                                          <td
                                            colSpan={5}
                                            className="px-3 py-4 text-center text-muted-foreground text-xs"
                                          >
                                            No cost entries yet.
                                          </td>
                                        </tr>
                                      )}
                                      {costs.map((cost, cIdx) => {
                                        const cogsTotal =
                                          Number(cost.unitCost) +
                                          Number(cost.shippingCost) +
                                          Number(cost.packagingCost);
                                        return (
                                          <tr
                                            key={cIdx}
                                            className="border-b last:border-0"
                                          >
                                            <td className="px-3 py-2">
                                              {formatCurrency(cost.unitCost)}
                                            </td>
                                            <td className="px-3 py-2">
                                              {formatCurrency(cost.shippingCost)}
                                            </td>
                                            <td className="px-3 py-2">
                                              {formatCurrency(
                                                cost.packagingCost
                                              )}
                                            </td>
                                            <td className="px-3 py-2">
                                              {new Date(
                                                cost.effectiveDate
                                              ).toLocaleDateString("en-EG", {
                                                year: "numeric",
                                                month: "short",
                                                day: "numeric",
                                              })}
                                            </td>
                                            <td className="px-3 py-2 font-medium">
                                              {formatCurrency(cogsTotal)}
                                            </td>
                                          </tr>
                                        );
                                      })}

                                      {/* Inline add form */}
                                      {isAdding && (
                                        <CostInputForm
                                          onSave={(entry) =>
                                            handleSaveCost(variant.id, entry)
                                          }
                                          onCancel={() =>
                                            setAddingCostFor(null)
                                          }
                                        />
                                      )}
                                    </tbody>
                                  </table>
                                </div>

                                {!isAdding && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAddingCostFor(variant.id);
                                    }}
                                  >
                                    <Plus className="h-4 w-4 mr-1" />
                                    Add Cost Entry
                                  </Button>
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
        </CardContent>
      </Card>
    </div>
  );
}
