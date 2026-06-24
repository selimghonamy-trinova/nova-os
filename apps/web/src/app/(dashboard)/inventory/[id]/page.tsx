"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, ChevronDown, ChevronRight, Plus, Pencil, Save, X, Package,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CostInputForm } from "@/components/inventory/cost-input-form";
import { formatCurrency, cn } from "@/lib/utils";
import { useProduct } from "@/lib/hooks/use-products";
import { apiClient } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";

type Variant = {
  id: string; title: string; sku: string; price: string;
  compareAtPrice: string | null; inventoryQuantity: number; barcode: string | null;
};

type CostEntry = { unitCost: string; shippingCost: string; packagingCost: string; effectiveDate: string };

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
  const qc = useQueryClient();
  const { data: product, isLoading, isError } = useProduct(params.id);

  const [expandedVariants, setExpandedVariants] = React.useState<Set<string>>(new Set());
  const [addingCostFor, setAddingCostFor] = React.useState<string | null>(null);
  const [localCosts, setLocalCosts] = React.useState<Record<string, CostEntry[]>>({});

  // Editing state
  const [editing, setEditing] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState("");
  const [editStatus, setEditStatus] = React.useState("");
  const [editVendor, setEditVendor] = React.useState("");
  const [editTags, setEditTags] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Variant inline editing
  const [editingVariant, setEditingVariant] = React.useState<string | null>(null);
  const [variantEdits, setVariantEdits] = React.useState<Record<string, any>>({});
  const [addingVariant, setAddingVariant] = React.useState(false);
  const [newVariant, setNewVariant] = React.useState({ title: "", sku: "", price: "", inventoryQuantity: "0" });

  React.useEffect(() => {
    if (product) {
      setEditTitle(product.title);
      setEditStatus(product.status);
      setEditVendor(product.vendor || "");
      setEditTags(product.tags || "");
    }
  }, [product]);

  function toggleVariant(variantId: string) {
    setExpandedVariants((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId); else next.add(variantId);
      return next;
    });
  }

  function getProductCosts(): CostEntry[] {
    return product?.costInputs ?? [];
  }

  async function handleSaveProductCost(entry: CostEntry) {
    const firstVariantId = product?.variants?.[0]?.id;
    if (!firstVariantId) return;
    try {
      await apiClient("/api/inventory/costs", {
        method: "POST",
        body: JSON.stringify({
          variantId: firstVariantId,
          unitCost: Number(entry.unitCost),
          shippingCost: Number(entry.shippingCost),
          packagingCost: Number(entry.packagingCost),
          effectiveDate: entry.effectiveDate,
        }),
      });
      qc.invalidateQueries({ queryKey: ["products", params.id] });
    } catch (err) {
      console.error("Failed to save cost:", err);
    }
    setAddingCostFor(null);
  }

  async function saveProduct() {
    setSaving(true);
    try {
      await apiClient(`/api/inventory/products/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle, status: editStatus, vendor: editVendor, tags: editTags }),
      });
      qc.invalidateQueries({ queryKey: ["products", params.id] });
      setEditing(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function saveVariant(variantId: string) {
    const edits = variantEdits[variantId];
    if (!edits) return;
    try {
      await apiClient(`/api/inventory/variants/${variantId}`, {
        method: "PATCH",
        body: JSON.stringify(edits),
      });
      qc.invalidateQueries({ queryKey: ["products", params.id] });
      setEditingVariant(null);
      setVariantEdits((prev) => { const n = { ...prev }; delete n[variantId]; return n; });
    } catch (err) {
      console.error(err);
    }
  }

  async function addVariant() {
    if (!newVariant.title) return;
    try {
      await apiClient(`/api/inventory/products/${params.id}/variants`, {
        method: "POST",
        body: JSON.stringify({
          title: newVariant.title,
          sku: newVariant.sku,
          price: Number(newVariant.price) || 0,
          inventoryQuantity: Number(newVariant.inventoryQuantity) || 0,
        }),
      });
      qc.invalidateQueries({ queryKey: ["products", params.id] });
      setAddingVariant(false);
      setNewVariant({ title: "", sku: "", price: "", inventoryQuantity: "0" });
    } catch (err) { console.error(err); }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-40" />
        <div className="space-y-2"><Skeleton className="h-8 w-64" /><Skeleton className="h-5 w-32" /></div>
        <Card><CardContent className="p-4 space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</CardContent></Card>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="space-y-4">
        <Link href="/inventory"><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back to Inventory</Button></Link>
        <EmptyState title={isError ? "Failed to load product" : "Product not found"} description={isError ? "Something went wrong." : "This product does not exist."} />
      </div>
    );
  }

  const variants: Variant[] = product.variants ?? [];
  const totalStock = variants.reduce((s: number, v: Variant) => s + Number(v.inventoryQuantity), 0);
  const priceRange = variants.length > 0
    ? { min: Math.min(...variants.map((v: Variant) => Number(v.price))), max: Math.max(...variants.map((v: Variant) => Number(v.price))) }
    : { min: 0, max: 0 };

  return (
    <div className="space-y-6">
      <Link href="/inventory"><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back to Inventory</Button></Link>

      {/* Product header */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Image */}
        {product.imageUrl ? (
          <div className="w-full lg:w-64 h-64 rounded-lg overflow-hidden border flex-shrink-0">
            <img src={product.imageUrl} alt={product.title} className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="w-full lg:w-64 h-64 rounded-lg overflow-hidden border flex-shrink-0 bg-muted flex items-center justify-center">
            <Package className="h-16 w-16 text-muted-foreground/30" />
          </div>
        )}

        {/* Details */}
        <div className="flex-1 space-y-4">
          <div className="flex items-start justify-between">
            {editing ? (
              <div className="space-y-3 flex-1 mr-4">
                <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="text-xl font-bold" />
                <div className="flex gap-2">
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input value={editVendor} onChange={(e) => setEditVendor(e.target.value)} placeholder="Vendor" className="w-40" />
                </div>
                <Input value={editTags} onChange={(e) => setEditTags(e.target.value)} placeholder="Tags (comma-separated)" />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveProduct} disabled={saving}><Save className="h-4 w-4 mr-1" />{saving ? "Saving..." : "Save"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(false)}><X className="h-4 w-4 mr-1" />Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold tracking-tight">{product.title}</h1>
                  <StatusBadge status={product.status} />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                  <span>Vendor: <span className="text-foreground">{product.vendor || "-"}</span></span>
                  <span>Type: <span className="text-foreground">{product.productType || "-"}</span></span>
                  <span>Shopify ID: <span className="text-foreground font-mono text-xs">{product.shopifyProductId}</span></span>
                </div>
                {product.tags && (
                  <div className="flex flex-wrap gap-1">
                    {product.tags.split(",").map((t: string) => (
                      <Badge key={t.trim()} variant="secondary" className="text-xs">{t.trim()}</Badge>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!editing && (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil className="h-4 w-4 mr-1" />Edit</Button>
            )}
          </div>

          {/* Quick stats */}
          <div className="flex flex-wrap gap-4">
            <div className="rounded-lg border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">Variants</p>
              <p className="text-lg font-bold">{variants.length}</p>
            </div>
            <div className="rounded-lg border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">Total Stock</p>
              <p className={cn("text-lg font-bold", stockColor(totalStock))}>{totalStock}</p>
            </div>
            <div className="rounded-lg border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">Price Range</p>
              <p className="text-lg font-bold">
                {priceRange.min === priceRange.max
                  ? formatCurrency(priceRange.min)
                  : `${formatCurrency(priceRange.min)} - ${formatCurrency(priceRange.max)}`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Variants */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            Variants <Badge variant="secondary" className="ml-2 text-xs">{variants.length}</Badge>
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setAddingVariant(true)} disabled={addingVariant}>
            <Plus className="h-4 w-4 mr-1" />Add Size
          </Button>
        </CardHeader>
        <CardContent>
          {variants.length === 0 ? (
            <EmptyState title="No variants" description="This product has no variants." />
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
                    <TableHead>Barcode</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {addingVariant && (
                    <TableRow className="bg-blue-500/5">
                      <TableCell></TableCell>
                      <TableCell>
                        <Select value={newVariant.title} onValueChange={(v) => setNewVariant(p => ({ ...p, title: v }))}>
                          <SelectTrigger className="h-7 w-28 text-xs"><SelectValue placeholder="Size..." /></SelectTrigger>
                          <SelectContent>
                            {["XS", "S", "M", "L", "XL", "XXL", "One Size", "Free Size"].map(s => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell><Input value={newVariant.sku} onChange={(e) => setNewVariant(p => ({ ...p, sku: e.target.value }))} placeholder="SKU" className="h-7 w-24 text-xs" /></TableCell>
                      <TableCell className="text-right"><Input type="number" value={newVariant.price} onChange={(e) => setNewVariant(p => ({ ...p, price: e.target.value }))} placeholder="Price" className="h-7 w-24 text-xs text-right" /></TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right"><Input type="number" value={newVariant.inventoryQuantity} onChange={(e) => setNewVariant(p => ({ ...p, inventoryQuantity: e.target.value }))} className="h-7 w-20 text-xs text-right" /></TableCell>
                      <TableCell></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="sm" variant="default" className="h-7 px-2 text-xs" onClick={addVariant}><Save className="h-3 w-3 mr-1" />Add</Button>
                          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setAddingVariant(false)}><X className="h-3 w-3" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  {variants.map((variant) => {
                    const stock = Number(variant.inventoryQuantity);
                    const isEditingThis = editingVariant === variant.id;
                    const edits = variantEdits[variant.id] || {};

                    return (
                      <React.Fragment key={variant.id}>
                        <TableRow>
                          <TableCell className="w-8"></TableCell>
                          <TableCell className="font-medium">{variant.title}</TableCell>
                          <TableCell>
                            {isEditingThis ? (
                              <Input value={edits.sku ?? variant.sku ?? ""} onChange={(e) => setVariantEdits(p => ({ ...p, [variant.id]: { ...p[variant.id], sku: e.target.value } }))} className="h-7 w-24 text-xs" onClick={(e) => e.stopPropagation()} />
                            ) : (
                              <span className="font-mono text-xs text-muted-foreground">{variant.sku || "-"}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {isEditingThis ? (
                              <Input type="number" value={edits.price ?? variant.price} onChange={(e) => setVariantEdits(p => ({ ...p, [variant.id]: { ...p[variant.id], price: e.target.value } }))} className="h-7 w-24 text-xs text-right" onClick={(e) => e.stopPropagation()} />
                            ) : formatCurrency(variant.price)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {variant.compareAtPrice ? formatCurrency(variant.compareAtPrice) : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            {isEditingThis ? (
                              <Input type="number" value={edits.inventoryQuantity ?? variant.inventoryQuantity} onChange={(e) => setVariantEdits(p => ({ ...p, [variant.id]: { ...p[variant.id], inventoryQuantity: parseInt(e.target.value) || 0 } }))} className="h-7 w-20 text-xs text-right" onClick={(e) => e.stopPropagation()} />
                            ) : (
                              <span className={cn("font-medium text-xs px-2 py-0.5 rounded-full", stockBg(stock), stockColor(stock))}>{stock}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{variant.barcode || "-"}</TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            {isEditingThis ? (
                              <div className="flex gap-1">
                                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => saveVariant(variant.id)}><Save className="h-3 w-3" /></Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setEditingVariant(null); setVariantEdits(p => { const n = { ...p }; delete n[variant.id]; return n; }); }}><X className="h-3 w-3" /></Button>
                              </div>
                            ) : (
                              <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditingVariant(variant.id)}><Pencil className="h-3 w-3" /></Button>
                            )}
                          </TableCell>
                        </TableRow>

                      </React.Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Product-Level Cost & Packaging */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Product Cost & Packaging</CardTitle>
        </CardHeader>
        <CardContent>
          {(() => {
            const costs = getProductCosts();
            const isAdding = addingCostFor === "product";
            return (
              <div className="space-y-3">
                <div className="rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="px-3 py-2 font-medium">Unit Cost</th>
                        <th className="px-3 py-2 font-medium">Shipping</th>
                        <th className="px-3 py-2 font-medium">Packaging</th>
                        <th className="px-3 py-2 font-medium">Effective Date</th>
                        <th className="px-3 py-2 font-medium">Total COGS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {costs.length === 0 && !isAdding && (
                        <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground text-xs">No cost entries yet. Add the product unit cost, shipping, and packaging cost.</td></tr>
                      )}
                      {costs.map((cost: CostEntry, cIdx: number) => {
                        const cogsTotal = Number(cost.unitCost) + Number(cost.shippingCost) + Number(cost.packagingCost);
                        return (
                          <tr key={cIdx} className="border-b last:border-0">
                            <td className="px-3 py-2">{formatCurrency(cost.unitCost)}</td>
                            <td className="px-3 py-2">{formatCurrency(cost.shippingCost)}</td>
                            <td className="px-3 py-2">{formatCurrency(cost.packagingCost)}</td>
                            <td className="px-3 py-2">{new Date(cost.effectiveDate).toLocaleDateString("en-EG", { year: "numeric", month: "short", day: "numeric" })}</td>
                            <td className="px-3 py-2 font-medium">{formatCurrency(cogsTotal)}</td>
                          </tr>
                        );
                      })}
                      {isAdding && <CostInputForm onSave={(entry) => handleSaveProductCost(entry)} onCancel={() => setAddingCostFor(null)} />}
                    </tbody>
                  </table>
                </div>
                {!isAdding && (
                  <Button variant="outline" size="sm" onClick={() => setAddingCostFor("product")}>
                    <Plus className="h-4 w-4 mr-1" />Add Cost Entry
                  </Button>
                )}
              </div>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
