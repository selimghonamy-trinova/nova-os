"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
  const [shippingCost, setShippingCost] = React.useState("");
  const [packagingCost, setPackagingCost] = React.useState("");
  const [effectiveDate, setEffectiveDate] = React.useState(
    new Date().toISOString().split("T")[0]
  );

  function handleSave() {
    if (!unitCost || !shippingCost || !packagingCost || !effectiveDate) return;
    onSave({
      unitCost: parseFloat(unitCost).toFixed(2),
      shippingCost: parseFloat(shippingCost).toFixed(2),
      packagingCost: parseFloat(packagingCost).toFixed(2),
      effectiveDate,
    });
  }

  return (
    <tr className="border-b bg-muted/30">
      <td className="p-2">
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="Unit cost"
          value={unitCost}
          onChange={(e) => setUnitCost(e.target.value)}
          className="h-8 text-sm"
        />
      </td>
      <td className="p-2">
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="Shipping"
          value={shippingCost}
          onChange={(e) => setShippingCost(e.target.value)}
          className="h-8 text-sm"
        />
      </td>
      <td className="p-2">
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="Packaging"
          value={packagingCost}
          onChange={(e) => setPackagingCost(e.target.value)}
          className="h-8 text-sm"
        />
      </td>
      <td className="p-2">
        <Input
          type="date"
          value={effectiveDate}
          onChange={(e) => setEffectiveDate(e.target.value)}
          className="h-8 text-sm"
        />
      </td>
      <td className="p-2">
        <div className="flex gap-1">
          <Button size="sm" className="h-8 text-xs" onClick={handleSave}>
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-xs"
            onClick={onCancel}
          >
            Cancel
          </Button>
        </div>
      </td>
    </tr>
  );
}
