"use client";

import * as React from "react";
import { format } from "date-fns";
import { Plus, Pencil, Trash2 } from "lucide-react";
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
import { mockExpenses, type MockExpense } from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// Category config
// ---------------------------------------------------------------------------

const CATEGORIES: { value: MockExpense["category"]; label: string; color: string }[] = [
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
  const [expenses, setExpenses] = React.useState<MockExpense[]>(mockExpenses);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  // Form state
  const [formCategory, setFormCategory] = React.useState<MockExpense["category"]>("other");
  const [formDescription, setFormDescription] = React.useState("");
  const [formAmount, setFormAmount] = React.useState("");
  const [formDate, setFormDate] = React.useState("");
  const [formRecurring, setFormRecurring] = React.useState(false);
  const [formInterval, setFormInterval] = React.useState<string>("monthly");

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

  function openEdit(expense: MockExpense) {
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
    const newExpense: MockExpense = {
      id: editingId || `exp_${Date.now()}`,
      category: formCategory,
      description: formDescription,
      amount: parseFloat(formAmount).toFixed(2),
      date: formDate,
      isRecurring: formRecurring,
      recurringInterval: formRecurring ? formInterval : null,
    };

    if (editingId) {
      setExpenses((prev) => prev.map((e) => (e.id === editingId ? newExpense : e)));
      showToast("Expense updated");
    } else {
      setExpenses((prev) => [newExpense, ...prev]);
      showToast("Expense added");
    }
    setSheetOpen(false);
    resetForm();
  }

  function handleDelete(id: string) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast("Expense deleted");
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
    const groups: { month: string; expenses: MockExpense[]; total: number }[] = [];
    const monthMap = new Map<string, MockExpense[]>();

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
            {grouped.map((group) => (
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
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </React.Fragment>
            ))}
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
                onValueChange={(v) => setFormCategory(v as MockExpense["category"])}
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
              disabled={!formDescription || !formAmount || !formDate}
            >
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
