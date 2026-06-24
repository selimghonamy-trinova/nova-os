"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface CostEntry {
  unitCost: string;
  shippingCost: string;
  packagingCost: string;
  effectiveDate: string;
}

interface CostInputFormProps {
  onSave: (entry: CostEntry) => void;
  onCancel: () => void;
}

export function CostInputForm({ onSave, onCancel }: CostInputFormProps) {
  const [unitCost, setUnitCost] = React.useState("");
  const [shippingCost, setShippingCost] = React.useState("0");
  const [packagingCost, setPackagingCost] = React.useState("0");
  const [saving, setSaving] = React.useState(false);
  const [effectiveDate, setEffectiveDate] = React.useState(
    new Date().toISOString().split("T")[0]
  );

  async function handleSave() {
    if (!unitCost) return;
    setSaving(true);
    try {
      await onSave({
        unitCost: parseFloat(unitCost || "0").toFixed(2),
        shippingCost: parseFloat(shippingCost || "0").toFixed(2),
        packagingCost: parseFloat(packagingCost || "0").toFixed(2),
        effectiveDate,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr className="border-b bg-muted/30">
      <td className="p-2">
        <Input type="number" min="0" step="0.01" placeholder="Unit cost *" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="h-8 text-sm" autoFocus />
      </td>
      <td className="p-2">
        <Input type="number" min="0" step="0.01" placeholder="0" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} className="h-8 text-sm" />
      </td>
      <td className="p-2">
        <Input type="number" min="0" step="0.01" placeholder="0" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} className="h-8 text-sm" />
      </td>
      <td className="p-2">
        <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} className="h-8 text-sm" />
      </td>
      <td className="p-2">
        <div className="flex gap-1">
          <Button size="sm" className="h-8 text-xs" onClick={handleSave} disabled={!unitCost || saving}>
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
          </Button>
          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={onCancel}>Cancel</Button>
        </div>
      </td>
    </tr>
  );
}
