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
import type { MockShipment } from "@/lib/mock-data";

interface AwbPrintDialogProps {
  shipments: MockShipment[];
}

export function AwbPrintDialog({ shipments }: AwbPrintDialogProps) {
  const pendingShipments = shipments.filter((s) => s.status === "pending" || s.status === "picked_up");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [generating, setGenerating] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  const allSelected = pendingShipments.length > 0 && selected.size === pendingShipments.length;

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pendingShipments.map((s) => s.id)));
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Print Air Waybills</DialogTitle>
          <DialogDescription>
            Select shipments to generate AWB labels for printing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 max-h-[300px] overflow-y-auto">
          {/* Select all */}
          <div className="flex items-center gap-3 pb-2 border-b">
            <Checkbox
              checked={allSelected}
              onCheckedChange={toggleAll}
              id="select-all"
            />
            <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
              Select all
            </label>
            <span className="ml-auto text-xs text-muted-foreground">
              {selected.size} of {pendingShipments.length} selected
            </span>
          </div>

          {pendingShipments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No pending shipments available.
            </p>
          ) : (
            pendingShipments.map((s) => (
              <div key={s.id} className="flex items-center gap-3">
                <Checkbox
                  checked={selected.has(s.id)}
                  onCheckedChange={() => toggle(s.id)}
                  id={s.id}
                />
                <label htmlFor={s.id} className="flex-1 cursor-pointer">
                  <p className="text-sm font-medium">{s.trackingNumber}</p>
                  <p className="text-xs text-muted-foreground">Order #{s.orderNumber}</p>
                </label>
              </div>
            ))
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
              {generating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {generating ? "Generating..." : "Generate AWB"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
