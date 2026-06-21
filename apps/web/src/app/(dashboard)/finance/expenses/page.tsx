"use client";

import * as React from "react";
import { format } from "date-fns";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from "@/lib/hooks/use-finance";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ExpenseCategory =
  | "photo_shoot"
  | "content_creation"
  | "pr_influencer"
  | "subscription"
  | "packaging_bulk"
  | "other";

interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  date: string;
  isRecurring: boolean;
  recurringInterval: string | null;
}

// ---------------------------------------------------------------------------
// Category config
// ---------------------------------------------------------------------------

const CATEGORIES: { value: ExpenseCategory; label: string; color: string }[] = [
  { value: "photo_shoot", label: "Photo Shoot", color: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-transparent" },
  { value: "content_creation", label: "Content Creation", color: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent" },
  { value: "pr_influencer", label: "PR & Influencers", color: "bg-pink-500/15 text-pink-700 dark:text-pink-400 border-transparent" },
  { value: "subscription", label: "Subscriptions", color: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-transparent" },
  { value: "packaging_bulk", label: "Packaging", color: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border-transparent" },
  { value: "other", label: "Other", color: "bg-muted text-muted-foreground border-transparent" },
];

const categoryMap = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]));

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ExpensesPage() {
  const { data: expensesData, isLoading, isError, error } = useExpenses();
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  const expenses: Expense[] = expensesData?.data ?? [];

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  // Form state
  const [formCategory, setFormCategory] = React.useState<ExpenseCategory>("other");
  const [formDescription, setFormDescription] = React.useState("");
  const [formAmount, setFormAmount] = React.useState("");
  const [formDate, setFormDate] = React.useState("");
  const [formRecurring, setFormRecurring] = React.useState(false);
  const [formInterval, setFormInterval] = React.useState<string>("monthly");

  const isMutating =
    createExpense.isPending || updateExpense.isPending || deleteExpense.isPending;

  function resetForm() {
    setFormCategory("other");
    setFormDescription("");
    setFormAmount("");
    setFormDate("");
    setFormRecurring(false);
    setFormInterval("monthly");
    setEditingId(null);
  }

  function openAdd() {
    resetForm();
    setSheetOpen(true);
  }

  function openEdit(expense: Expense) {
    setEditingId(expense.id);
    setFormCategory(expense.category);
    setFormDescription(expense.description);
    setFormAmount(expense.amount);
    setFormDate(expense.date);
    setFormRecurring(expense.isRecurring);
    setFormInterval(expense.recurringInterval || "monthly");
    setSheetOpen(true);
  }

  function handleSave() {
    const payload = {
      category: formCategory,
      description: formDescription,
      amount: parseFloat(formAmount).toFixed(2),
      date: formDate,
      isRecurring: formRecurring,
      recurringInterval: formRecurring ? formInterval : null,
    };

    if (editingId) {
      updateExpense.mutate(
        { id: editingId, ...payload },
        {
          onSuccess: () => {
            setSheetOpen(false);
            resetForm();
            showToast("Expense updated");
          },
        }
      );
    } else {
      createExpense.mutate(payload, {
        onSuccess: () => {
          setSheetOpen(false);
          resetForm();
          showToast("Expense added");
        },
      });
    }
  }

  function handleDelete(id: string) {
    deleteExpense.mutate(id, {
      onSuccess: () => showToast("Expense deleted"),
    });
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // Group by month
  const grouped = React.useMemo(() => {
    const sorted = [...expenses].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    const groups: { month: string; expenses: Expense[]; total: number }[] = [];
    const monthMap = new Map<string, Expense[]>();

    for (const e of sorted) {
      const month = format(new Date(e.date), "MMMM yyyy");
      if (!monthMap.has(month)) monthMap.set(month, []);
      monthMap.get(month)!.push(e);
    }

    for (const [month, exps] of monthMap) {
      groups.push({
        month,
        expenses: exps,
        total: exps.reduce((sum, e) => sum + parseFloat(e.amount), 0),
      });
    }

    return groups;
  }, [expenses]);

  // Current month total
  const currentMonthGroup = grouped[0];

  // ---------------------------------------------------------------------------
  // Loading state
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-7 w-48 animate-pulse rounded bg-muted" />
          <div className="h-9 w-32 animate-pulse rounded bg-muted" />
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Recurring</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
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
          Failed to load expenses{error instanceof Error ? `: ${error.message}` : "."}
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
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {currentMonthGroup && (
          <p className="text-lg font-semibold">
            {currentMonthGroup.month}: {formatCurrency(currentMonthGroup.total)} total
          </p>
        )}
        <Button size="sm" onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Add Expense
        </Button>
      </div>

      {/* Expenses Table (grouped by month) */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Recurring</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No expenses recorded yet. Add your first expense to start tracking costs.
                </TableCell>
              </TableRow>
            ) : (
              grouped.map((group) => (
                <React.Fragment key={group.month}>
                  {/* Month header row */}
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={3} className="font-semibold text-sm">
                      {group.month}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-sm">
                      {formatCurrency(group.total)}
                    </TableCell>
                    <TableCell colSpan={2} />
                  </TableRow>

                  {group.expenses.map((expense) => {
                    const cat = categoryMap[expense.category];
                    return (
                      <TableRow key={expense.id}>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(expense.date), "MMM dd")}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cat?.color}>
                            {cat?.label || expense.category}
                          </Badge>
                        </TableCell>
                        <TableCell>{expense.description}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(expense.amount)}
                        </TableCell>
                        <TableCell>
                          {expense.isRecurring ? (
                            <Badge variant="outline" className="border-transparent bg-blue-500/15 text-blue-700 dark:text-blue-400">
                              {expense.recurringInterval
                                ? expense.recurringInterval.charAt(0).toUpperCase() + expense.recurringInterval.slice(1)
                                : "Recurring"}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">One-time</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(expense)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(expense.id)}
                              disabled={deleteExpense.isPending}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingId ? "Edit Expense" : "Add Expense"}</SheetTitle>
            <SheetDescription>
              {editingId
                ? "Update the expense details below."
                : "Add a new expense to track your costs."}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 mt-6">
            <div className="space-y-2">
              <Label htmlFor="exp-category">Category</Label>
              <Select
                value={formCategory}
                onValueChange={(v) => setFormCategory(v as ExpenseCategory)}
              >
                <SelectTrigger id="exp-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="exp-desc">Description</Label>
              <Input
                id="exp-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="What was this expense for?"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="exp-amount">Amount (EGP)</Label>
              <Input
                id="exp-amount"
                type="number"
                min={0}
                step={0.01}
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="exp-date">Date</Label>
              <Input
                id="exp-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="exp-recurring"
                checked={formRecurring}
                onCheckedChange={setFormRecurring}
              />
              <Label htmlFor="exp-recurring">Recurring expense</Label>
            </div>

            {formRecurring && (
              <div className="space-y-2">
                <Label htmlFor="exp-interval">Interval</Label>
                <Select value={formInterval} onValueChange={setFormInterval}>
                  <SelectTrigger id="exp-interval">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <SheetFooter className="mt-6">
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formDescription || !formAmount || !formDate || isMutating}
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
