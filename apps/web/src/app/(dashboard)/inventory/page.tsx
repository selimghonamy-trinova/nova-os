"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search, ChevronDown, ChevronRight, Package, AlertTriangle,
  Save, X, Loader2, AlertCircle, CheckCircle2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useProducts } from "@/lib/hooks/use-products";
import { apiClient } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";

function stockColor(qty: number) {
  if (qty === 0) return "text-red-600 dark:text-red-400";
  if (qty <= 5) return "text-orange-600 dark:text-orange-400";
  if (qty <= 15) return "text-yellow-600 dark:text-yellow-400";
  return "text-green-600 dark:text-green-400";
}
function stockBg(qty: number) {
  if (qty === 0) return "bg-red-500/15";
  if (qty <= 5) return "bg-orange-500/15";
  if (qty <= 15) return "bg-yellow-500/15";
  return "bg-green-500/15";
}
function stockLabel(qty: number) {
  if (qty === 0) return "Out of Stock";
  if (qty <= 5) return "Critical";
  if (qty <= 15) return "Low";
  return "In Stock";
}

export default function InventoryPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("active");
  const [stockFilter, setStockFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [editing, setEditing] = React.useState<Record<string, number>>({});
  const [saving, setSaving] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => { setPage(1); }, [statusFilter, stockFilter]);

  // Restore from URL
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    if (p.get("q")) { setSearch(p.get("q")!); setDebouncedSearch(p.get("q")!); }
    if (p.get("status")) setStatusFilter(p.get("status")!);
    if (p.get("stock")) setStockFilter(p.get("stock")!);
    if (p.get("page")) setPage(Number(p.get("page")));
  }, []);

  // Save to URL
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams();
    if (debouncedSearch) p.set("q", debouncedSearch);
    if (statusFilter !== "active") p.set("status", statusFilter);
    if (stockFilter !== "all") p.set("stock", stockFilter);
    if (page > 1) p.set("page", String(page));
    window.history.replaceState(null, "", p.toString() ? `/inventory?${p}` : "/inventory");
  }, [debouncedSearch, statusFilter, stockFilter, page]);

  const params = React.useMemo(() => {
    const p: Record<string, string> = { page: String(page), limit: "50" };
    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter !== "all") p.status = statusFilter;
    return p;
  }, [page, debouncedSearch, statusFilter]);

  const { data, isLoading } = useProducts(params);
  let products: any[] = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const totalPages = Number(data?.totalPages ?? 1);
  const stats = data?.stats;

  // Client-side stock filter
  if (stockFilter === "out") products = products.filter((p: any) => (p.variants || []).some((v: any) => v.inventoryQuantity === 0));
  else if (stockFilter === "low") products = products.filter((p: any) => (p.variants || []).some((v: any) => v.inventoryQuantity > 0 && v.inventoryQuantity <= 15));
  else if (stockFilter === "ok") products = products.filter((p: any) => (p.variants || []).every((v: any) => v.inventoryQuantity > 15));

  // Restock list — all variants sorted by stock ascending
  const restockList = React.useMemo(() => {
    const all: any[] = [];
    for (const p of data?.data ?? []) {
      for (const v of p.variants || []) {
        if (v.inventoryQuantity <= 15) {
          all.push({ productTitle: p.title, productImage: p.imageUrl, ...v });
        }
      }
    }
    return all.sort((a, b) => a.inventoryQuantity - b.inventoryQuantity);
  }, [data]);

  function toggleExpand(id: string) {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  function startEdit(variantId: string, currentQty: number) {
    setEditing(prev => ({ ...prev, [variantId]: currentQty }));
  }

  function cancelEdit(variantId: string) {
    setEditing(prev => { const n = { ...prev }; delete n[variantId]; return n; });
  }

  async function saveStock(variantId: string) {
    const qty = editing[variantId];
    if (qty === undefined) return;
    setSaving(variantId);
    try {
      await apiClient(`/api/inventory/variants/${variantId}`, {
        method: "PATCH",
        body: JSON.stringify({ inventoryQuantity: qty }),
      });
      qc.invalidateQueries({ queryKey: ["products"] });
      cancelEdit(variantId);
    } catch (err) { console.error(err); }
    finally { setSaving(null); }
  }

  if (isLoading) return <div className="space-y-6"><Skeleton className="h-8 w-48" /><div className="grid grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div><Skeleton className="h-64" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Inventory Management</h1>
        <p className="text-sm text-muted-foreground">Stock levels, restock alerts, and size management — synced with Shopify</p>
      </div>

      {/* Dashboard */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatBox label="Active Products" value={stats.activeProducts} icon={Package} />
          <StatBox label="Total Stock" value={stats.totalStock} icon={CheckCircle2} color="green" />
          <StatBox label="Total Variants" value={stats.totalVariants} icon={Package} />
          <StatBox label="Out of Stock" value={stats.outOfStock} icon={AlertCircle} color={stats.outOfStock > 0 ? "red" : "green"} />
          <StatBox label="Low Stock (≤15)" value={stats.lowStock} icon={AlertTriangle} color={stats.lowStock > 0 ? "yellow" : "green"} />
          <StatBox label="Draft Products" value={stats.draftProducts} icon={Package} />
        </div>
      )}

      {/* Restock Alert */}
      {restockList.length > 0 && (
        <Card className="border-yellow-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-yellow-600" />Restock Needed — {restockList.length} variants low or out</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {restockList.slice(0, 12).map((v: any, i: number) => (
                <div key={i} className={cn("rounded-md border px-3 py-1.5 text-xs flex items-center gap-2", stockBg(v.inventoryQuantity))}>
                  <span className="font-medium">{v.productTitle}</span>
                  <span className="text-muted-foreground">{v.title}</span>
                  <span className={cn("font-bold", stockColor(v.inventoryQuantity))}>{v.inventoryQuantity}</span>
                </div>
              ))}
              {restockList.length > 12 && <span className="text-xs text-muted-foreground self-center">+{restockList.length - 12} more</span>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
        <Select value={stockFilter} onValueChange={setStockFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stock Levels</SelectItem>
            <SelectItem value="out">Out of Stock</SelectItem>
            <SelectItem value="low">Low Stock (≤15)</SelectItem>
            <SelectItem value="ok">In Stock (&gt;15)</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{products.length} product{products.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Product List */}
      {products.length === 0 ? <EmptyState title="No products" description="Try a different filter." /> : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead className="w-12"></TableHead>
                <TableHead>Product</TableHead>
                <TableHead className="text-center">Sizes</TableHead>
                <TableHead className="text-right">Total Stock</TableHead>
                <TableHead>Stock Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product: any) => {
                const isOpen = expanded.has(product.id);
                const pvariants: any[] = product.variants || [];
                const stock = product.totalStock || 0;
                const hasOut = pvariants.some((v: any) => v.inventoryQuantity === 0);
                const hasLow = pvariants.some((v: any) => v.inventoryQuantity > 0 && v.inventoryQuantity <= 15);

                return (
                  <React.Fragment key={product.id}>
                    <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => toggleExpand(product.id)}>
                      <TableCell>{isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}</TableCell>
                      <TableCell>
                        {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-10 w-10 rounded object-cover" /> : <div className="h-10 w-10 rounded bg-muted flex items-center justify-center"><Package className="h-4 w-4 text-muted-foreground/50" /></div>}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-sm">{product.title}</p>
                        {product.vendor && <p className="text-[10px] text-muted-foreground">{product.vendor}</p>}
                      </TableCell>
                      <TableCell className="text-center text-sm">{pvariants.length}</TableCell>
                      <TableCell className="text-right">
                        <span className={cn("font-bold text-sm px-2 py-0.5 rounded-full", stockBg(stock), stockColor(stock))}>{stock}</span>
                      </TableCell>
                      <TableCell>
                        {hasOut ? (
                          <Badge variant="destructive" className="text-[10px]"><AlertCircle className="h-3 w-3 mr-1" />Has Out of Stock</Badge>
                        ) : hasLow ? (
                          <Badge variant="outline" className="text-[10px] border-yellow-500/30 text-yellow-600"><AlertTriangle className="h-3 w-3 mr-1" />Low Stock</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] border-green-500/30 text-green-600"><CheckCircle2 className="h-3 w-3 mr-1" />All Stocked</Badge>
                        )}
                      </TableCell>
                    </TableRow>

                    {isOpen && (
                      <TableRow className="bg-muted/20 hover:bg-muted/20">
                        <TableCell colSpan={6} className="p-0">
                          <div className="px-4 py-3">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b text-muted-foreground">
                                  <th className="px-3 py-1.5 text-left font-medium">Size</th>
                                  <th className="px-3 py-1.5 text-left font-medium">SKU</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Stock</th>
                                  <th className="px-3 py-1.5 text-center font-medium">Status</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Edit Stock</th>
                                </tr>
                              </thead>
                              <tbody>
                                {pvariants.map((v: any) => {
                                  const qty = v.inventoryQuantity || 0;
                                  const isEditing = editing[v.id] !== undefined;
                                  const isSaving = saving === v.id;
                                  return (
                                    <tr key={v.id} className="border-b last:border-0">
                                      <td className="px-3 py-2 font-medium">{v.title}</td>
                                      <td className="px-3 py-2 font-mono text-muted-foreground">{v.sku || "—"}</td>
                                      <td className="px-3 py-2 text-right">
                                        <span className={cn("font-bold px-2 py-0.5 rounded", stockBg(qty), stockColor(qty))}>{qty}</span>
                                      </td>
                                      <td className="px-3 py-2 text-center">
                                        <span className={cn("text-[10px] font-medium", stockColor(qty))}>{stockLabel(qty)}</span>
                                      </td>
                                      <td className="px-3 py-2 text-right">
                                        {isEditing ? (
                                          <div className="flex items-center justify-end gap-1">
                                            <Input
                                              type="number" min="0"
                                              value={editing[v.id]}
                                              onChange={(e) => setEditing(prev => ({ ...prev, [v.id]: parseInt(e.target.value) || 0 }))}
                                              className="h-7 w-20 text-xs text-right"
                                            />
                                            <Button size="sm" variant="default" className="h-7 px-2" onClick={() => saveStock(v.id)} disabled={isSaving}>
                                              {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                                            </Button>
                                            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => cancelEdit(v.id)}>
                                              <X className="h-3 w-3" />
                                            </Button>
                                          </div>
                                        ) : (
                                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); startEdit(v.id, qty); }}>
                                            Edit
                                          </Button>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color?: string }) {
  const c = color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-600 dark:text-red-400" : color === "yellow" ? "text-yellow-600 dark:text-yellow-400" : "";
  return (
    <Card><CardContent className="p-3 flex items-center gap-2">
      <Icon className={cn("h-5 w-5 flex-shrink-0", c || "text-muted-foreground")} />
      <div><p className="text-[10px] text-muted-foreground">{label}</p><p className={cn("text-lg font-bold", c)}>{value}</p></div>
    </CardContent></Card>
  );
}
