"use client";

import * as React from "react";
import { format, subDays, startOfDay, startOfMonth } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

// ---------------------------------------------------------------------------
// Preset helpers
// ---------------------------------------------------------------------------

type Preset = { label: string; from: Date; to: Date };

function getPresets(): Preset[] {
  const today = startOfDay(new Date());
  return [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: subDays(today, 1), to: subDays(today, 1) },
    { label: "Last 7d", from: subDays(today, 6), to: today },
    { label: "Last 30d", from: subDays(today, 29), to: today },
    { label: "This Month", from: startOfMonth(today), to: today },
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface DateRangePickerProps {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}

export function DateRangePicker({ from, to, onChange }: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);

  const selected: DateRange = {
    from: new Date(from),
    to: new Date(to),
  };

  const presets = getPresets();

  function applyPreset(preset: Preset) {
    onChange({
      from: preset.from.toISOString(),
      to: preset.to.toISOString(),
    });
    setOpen(false);
  }

  function handleSelect(range: DateRange | undefined) {
    if (range?.from && range?.to) {
      onChange({
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      });
    } else if (range?.from) {
      onChange({
        from: range.from.toISOString(),
        to: range.from.toISOString(),
      });
    }
  }

  const label =
    from && to
      ? `${format(new Date(from), "MMM dd, yyyy")} - ${format(new Date(to), "MMM dd, yyyy")}`
      : "Pick a date range";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Preset buttons */}
      {presets.map((p) => (
        <Button
          key={p.label}
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => applyPreset(p)}
        >
          {p.label}
        </Button>
      ))}

      {/* Calendar popover */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn("h-8 gap-1.5 text-xs font-normal", !from && "text-muted-foreground")}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {label}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <DayPicker
            mode="range"
            defaultMonth={selected.from}
            selected={selected}
            onSelect={handleSelect}
            numberOfMonths={2}
            classNames={{
              months: "flex flex-col sm:flex-row gap-2 p-3",
              month_caption: "flex justify-center pt-1 relative items-center text-sm font-medium",
              nav: "flex items-center gap-1",
              button_previous: "absolute left-1 top-0 inline-flex items-center justify-center rounded-md h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
              button_next: "absolute right-1 top-0 inline-flex items-center justify-center rounded-md h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
              month_grid: "w-full border-collapse",
              weekdays: "flex",
              weekday: "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
              week: "flex w-full mt-2",
              day: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
              day_button: "h-9 w-9 p-0 font-normal rounded-md hover:bg-accent hover:text-accent-foreground",
              selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
              today: "bg-accent text-accent-foreground",
              outside: "text-muted-foreground opacity-50",
              disabled: "text-muted-foreground opacity-50",
              range_middle: "bg-accent text-accent-foreground",
              hidden: "invisible",
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
