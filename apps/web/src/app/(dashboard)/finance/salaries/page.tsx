"use client";

import * as React from "react";
import { Plus, Pencil, UserX, Loader2, CheckCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KpiCard } from "@/components/common/kpi-card";
import { formatCurrency } from "@/lib/utils";
import {
  useSalaries,
  useCreateSalary,
  useUpdateSalary,
  useDeleteSalary,
} from "@/lib/hooks/use-finance";
import { apiClient } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Employee {
  id: string;
  name: string;
  title: string;
  baseSalary: string;
  payDay: number;
  allowances: string;
  commissionType: string | null;
  commissionValue: string | null;
  isActive: boolean;
  lastPaidAt: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function estimateCommission(emp: Employee): number {
  if (!emp.commissionType || !emp.commissionValue) return 0;
  const val = parseFloat(emp.commissionValue);
  if (emp.commissionType === "percentage") {
    // Estimate: 2% of ~60,000 avg monthly revenue per employee scope
    return (val / 100) * 60000;
  }
  if (emp.commissionType === "fixed") {
    // Estimate: fixed amount per order * ~40 orders/month
    return val * 40;
  }
  return 0;
}

function estimateTotal(emp: Employee): number {
  return parseFloat(emp.baseSalary) + parseFloat(emp.allowances) + estimateCommission(emp);
}

function commissionLabel(emp: Employee): string {
  if (!emp.commissionType || !emp.commissionValue) return "-";
  if (emp.commissionType === "percentage") return `${emp.commissionValue}% of sales`;
  if (emp.commissionType === "fixed") return `EGP ${emp.commissionValue}/order`;
  return "-";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SalariesPage() {
  const { data: salariesData, isLoading, isError, error } = useSalaries();
  const createSalary = useCreateSalary();
  const updateSalary = useUpdateSalary();
  const deleteSalary = useDeleteSalary();

  const employees: Employee[] = salariesData?.data ?? [];

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  // Form state
  const [formName, setFormName] = React.useState("");
  const [formTitle, setFormTitle] = React.useState("");
  const [formSalary, setFormSalary] = React.useState("");
  const [formPayDay, setFormPayDay] = React.useState("25");
  const [formAllowances, setFormAllowances] = React.useState("0");
  const [formCommType, setFormCommType] = React.useState("none");
  const [formCommValue, setFormCommValue] = React.useState("");
  const [formActive, setFormActive] = React.useState(true);

  const qc = useQueryClient();
  const [paying, setPaying] = React.useState<string | null>(null);
  const isMutating = createSalary.isPending || updateSalary.isPending || deleteSalary.isPending;

  async function handlePay(emp: Employee) {
    setPaying(emp.id);
    try {
      await apiClient(`/api/salaries/${emp.id}/pay`, { method: "POST" });
      qc.invalidateQueries({ queryKey: ["finance", "salaries"] });
      qc.invalidateQueries({ queryKey: ["finance", "expenses"] });
      qc.invalidateQueries({ queryKey: ["finance", "pnl"] });
      showToast(`Paid ${emp.name}: ${formatCurrency(parseFloat(emp.baseSalary) + parseFloat(emp.allowances))}`);
    } catch (err) { console.error(err); }
    finally { setPaying(null); }
  }

  // Metrics
  const activeEmployees = employees.filter((e) => e.isActive);
  const totalPayroll = activeEmployees.reduce(
    (sum, e) => sum + parseFloat(e.baseSalary) + parseFloat(e.allowances),
    0
  );
  const totalCommissions = activeEmployees.reduce(
    (sum, e) => sum + estimateCommission(e),
    0
  );

  function resetForm() {
    setFormName("");
    setFormTitle("");
    setFormSalary("");
    setFormPayDay("25");
    setFormAllowances("0");
    setFormCommType("none");
    setFormCommValue("");
    setFormActive(true);
    setEditingId(null);
  }

  function openAdd() {
    resetForm();
    setSheetOpen(true);
  }

  function openEdit(emp: Employee) {
    setEditingId(emp.id);
    setFormName(emp.name);
    setFormTitle(emp.title);
    setFormSalary(emp.baseSalary);
    setFormPayDay(String(emp.payDay));
    setFormAllowances(emp.allowances);
    setFormCommType(emp.commissionType || "none");
    setFormCommValue(emp.commissionValue || "");
    setFormActive(emp.isActive);
    setSheetOpen(true);
  }

  function handleSave() {
    const payload = {
      name: formName,
      title: formTitle,
      baseSalary: parseFloat(formSalary).toFixed(2),
      payDay: parseInt(formPayDay, 10),
      allowances: parseFloat(formAllowances || "0").toFixed(2),
      commissionType: formCommType === "none" ? null : formCommType,
      commissionValue: formCommType === "none" ? null : formCommValue,
      isActive: formActive,
    };

    if (editingId) {
      updateSalary.mutate(
        { id: editingId, ...payload },
        {
          onSuccess: () => {
            setSheetOpen(false);
            resetForm();
            showToast("Employee updated");
          },
        }
      );
    } else {
      createSalary.mutate(payload, {
        onSuccess: () => {
          setSheetOpen(false);
          resetForm();
          showToast("Employee added");
        },
      });
    }
  }

  function toggleActive(emp: Employee) {
    updateSalary.mutate(
      { id: emp.id, isActive: !emp.isActive },
      {
        onSuccess: () => showToast("Employee status updated"),
      }
    );
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // ---------------------------------------------------------------------------
  // Loading state
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-lg border p-6">
              <div className="h-4 w-32 animate-pulse rounded bg-muted mb-2" />
              <div className="h-7 w-24 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end">
          <div className="h-9 w-36 animate-pulse rounded bg-muted" />
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Title</TableHead>
                <TableHead className="text-right">Base Salary</TableHead>
                <TableHead className="text-right">Allowances</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead className="text-right">Total (est.)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 8 }).map((_, j) => (
                    <TableCell key={j}>
                      <div className="h-4 w-full animate-pulse rounded bg-muted" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Error state
  // ---------------------------------------------------------------------------

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <p className="text-sm text-destructive">
          Failed to load salaries{error instanceof Error ? `: ${error.message}` : "."}
        </p>
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-6">
      {/* Payroll Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total Monthly Payroll"
          value={formatCurrency(totalPayroll)}
        />
        <KpiCard
          title="Active Employees"
          value={String(activeEmployees.length)}
        />
        <KpiCard
          title="Estimated Commissions"
          value={formatCurrency(totalCommissions)}
        />
      </div>

      {/* Header */}
      <div className="flex items-center justify-end">
        <Button size="sm" onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Add Employee
        </Button>
      </div>

      {/* Employees Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="text-right">Base Salary</TableHead>
              <TableHead className="text-right">Allowances</TableHead>
              <TableHead>Commission</TableHead>
              <TableHead className="text-right">Total (est.)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Paid</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  No employees added yet. Add your first team member to start tracking payroll.
                </TableCell>
              </TableRow>
            ) : (
              employees.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell className="font-medium">{emp.name}</TableCell>
                  <TableCell className="text-muted-foreground">{emp.title}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(emp.baseSalary)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {parseFloat(emp.allowances) > 0
                      ? formatCurrency(emp.allowances)
                      : "-"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {commissionLabel(emp)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatCurrency(estimateTotal(emp))}
                  </TableCell>
                  <TableCell>
                    {emp.isActive ? (
                      <Badge
                        variant="outline"
                        className="border-transparent bg-green-500/15 text-green-700 dark:text-green-400"
                      >
                        Active
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-transparent bg-muted text-muted-foreground"
                      >
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {emp.lastPaidAt ? new Date(emp.lastPaidAt).toLocaleDateString("en-EG", { month: "short", day: "numeric" }) : "Never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {emp.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-green-700 dark:text-green-400 border-green-500/30 hover:bg-green-500/10"
                          onClick={() => handlePay(emp)}
                          disabled={paying === emp.id}
                        >
                          <CheckCircle className="h-3.5 w-3.5 mr-1" />
                          {paying === emp.id ? "Paying..." : "Paid"}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(emp)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleActive(emp)}
                        title={emp.isActive ? "Deactivate" : "Activate"}
                        disabled={updateSalary.isPending}
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { if (confirm(`Delete ${emp.name}?`)) deleteSalary.mutate(emp.id, { onSuccess: () => showToast("Employee deleted") }); }}
                        title="Delete"
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingId ? "Edit Employee" : "Add Employee"}</SheetTitle>
            <SheetDescription>
              {editingId
                ? "Update the employee details."
                : "Add a new team member to the payroll."}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 mt-6">
            <div className="space-y-2">
              <Label htmlFor="emp-name">Name</Label>
              <Input
                id="emp-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="emp-title">Title</Label>
              <Input
                id="emp-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Job title"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emp-salary">Base Salary (EGP)</Label>
                <Input
                  id="emp-salary"
                  type="number"
                  min={0}
                  value={formSalary}
                  onChange={(e) => setFormSalary(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emp-payday">Pay Day (1-28)</Label>
                <Input
                  id="emp-payday"
                  type="number"
                  min={1}
                  max={28}
                  value={formPayDay}
                  onChange={(e) => setFormPayDay(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="emp-allowances">Allowances (EGP)</Label>
              <Input
                id="emp-allowances"
                type="number"
                min={0}
                value={formAllowances}
                onChange={(e) => setFormAllowances(e.target.value)}
                placeholder="0"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="emp-comm-type">Commission Type</Label>
              <Select value={formCommType} onValueChange={setFormCommType}>
                <SelectTrigger id="emp-comm-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="percentage">Percentage of Sales</SelectItem>
                  <SelectItem value="fixed">Fixed per Order</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formCommType !== "none" && (
              <div className="space-y-2">
                <Label htmlFor="emp-comm-value">
                  Commission Value {formCommType === "percentage" ? "(%)" : "(EGP per order)"}
                </Label>
                <Input
                  id="emp-comm-value"
                  type="number"
                  min={0}
                  step={formCommType === "percentage" ? 0.1 : 1}
                  value={formCommValue}
                  onChange={(e) => setFormCommValue(e.target.value)}
                  placeholder="0"
                />
              </div>
            )}

            <div className="flex items-center gap-3">
              <Switch
                id="emp-active"
                checked={formActive}
                onCheckedChange={setFormActive}
              />
              <Label htmlFor="emp-active">Active</Label>
            </div>
          </div>

          <SheetFooter className="mt-6">
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formName || !formTitle || !formSalary || isMutating}
            >
              {isMutating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingId ? "Update" : "Save"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border bg-background px-4 py-3 shadow-lg animate-in slide-in-from-bottom-5">
          <p className="text-sm font-medium">{toast}</p>
        </div>
      )}
    </div>
  );
}
