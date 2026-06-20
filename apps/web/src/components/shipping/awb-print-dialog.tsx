"use client";

import * as React from "react";
import { Loader2, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";
import type { MockShipment } from "@/lib/mock-data";

interface AwbPrintDialogProps {
  shipments: MockShipment[];
}

export function AwbPrintDialog({ shipments }: AwbPrintDialogProps) {
  // Show shipments that haven't been printed, or are new / in progress
  const printableShipments = shipments.filter(
    (s) =>
      !s.isPrinted ||
      s.statusCategory === "new" ||
      s.statusCategory === "in_progress"
  );
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [generating, setGenerating] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  const allSelected =
    printableShipments.length > 0 &&
    selected.size === printableShipments.length;

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(printableShipments.map((s) => s.id)));
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleGenerate() {
    setGenerating(true);
    setTimeout(() => {
      setGenerating(false);
      setReady(true);
    }, 1500);
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      setSelected(new Set());
      setGenerating(false);
      setReady(false);
    }
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Printer className="mr-2 h-4 w-4" />
          Print AWB
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Print Air Waybills</DialogTitle>
          <DialogDescription>
            Select shipments to generate AWB labels for printing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {/* Select all */}
          <div className="flex items-center gap-3 pb-2 border-b">
            <Checkbox
              checked={allSelected}
              onCheckedChange={toggleAll}
              id="select-all-awb"
            />
            <label
              htmlFor="select-all-awb"
              className="text-sm font-medium cursor-pointer"
            >
              Select all
            </label>
            <span className="ml-auto text-xs text-muted-foreground">
              {selected.size} of {printableShipments.length} selected
            </span>
          </div>

          {printableShipments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No printable shipments available.
            </p>
          ) : (
            printableShipments.map((s) => {
              const collectionNum = parseFloat(s.collectionAmount);
              return (
                <div
                  key={s.id}
                  className="flex items-start gap-3 py-2 px-1 rounded hover:bg-accent/50 transition-colors"
                >
                  <Checkbox
                    checked={selected.has(s.id)}
                    onCheckedChange={() => toggle(s.id)}
                    id={`awb-${s.id}`}
                    className="mt-0.5"
                  />
                  <label
                    htmlFor={`awb-${s.id}`}
                    className="flex-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold font-mono">
                        {s.bostaOrderId}
                      </p>
                      {collectionNum > 0 && (
                        <span className="text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                          COD {formatCurrency(collectionNum)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-xs text-muted-foreground">
                        {s.customerName}
                      </p>
                      <span className="text-muted-foreground">-</span>
                      <p className="text-xs text-muted-foreground">
                        {s.customerCity}
                      </p>
                    </div>
                    <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                      {s.trackingNumber} &middot; {s.shopifyOrderNumber}
                    </p>
                  </label>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter>
          {ready ? (
            <Button size="sm" className="gap-2">
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={selected.size === 0 || generating}
              onClick={handleGenerate}
            >
              {generating && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {generating ? "Generating..." : `Generate AWB (${selected.size})`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
