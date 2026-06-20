"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface TimelineStep {
  label: string;
  status: "completed" | "current" | "pending";
  timestamp?: string;
}

const STEPS = [
  { key: "pending", label: "Pending" },
  { key: "picked_up", label: "Picked Up" },
  { key: "in_transit", label: "In Transit" },
  { key: "delivered", label: "Delivered" },
] as const;

type ShipmentStatus = "pending" | "picked_up" | "in_transit" | "delivered" | "returned";

function stepIndex(status: ShipmentStatus): number {
  if (status === "returned") return -1; // special case
  return STEPS.findIndex((s) => s.key === status);
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts);
  return d.toLocaleDateString("en-EG", {
    month: "short",
    day: "numeric",
  }) + " " + d.toLocaleTimeString("en-EG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

interface ShippingTimelineProps {
  status: ShipmentStatus;
  timestamps?: {
    pending?: string;
    picked_up?: string;
    in_transit?: string;
    delivered?: string;
  };
}

export function ShippingTimeline({ status, timestamps }: ShippingTimelineProps) {
  const currentIdx = stepIndex(status);
  const isReturned = status === "returned";

  return (
    <div className="flex flex-col gap-0">
      {STEPS.map((step, idx) => {
        const isCompleted = !isReturned && idx < currentIdx;
        const isCurrent = !isReturned && idx === currentIdx;
        const isFuture = isReturned || idx > currentIdx;
        const isLast = idx === STEPS.length - 1;
        const ts = timestamps?.[step.key];

        return (
          <div key={step.key} className="flex gap-3">
            {/* Vertical line + circle */}
            <div className="flex flex-col items-center">
              {/* Circle */}
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border-2 shrink-0",
                  isCompleted &&
                    "border-green-500 bg-green-500 text-white",
                  isCurrent &&
                    "border-primary bg-primary text-primary-foreground",
                  isFuture &&
                    "border-muted-foreground/30 bg-background"
                )}
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5" />
                ) : isCurrent ? (
                  <div className="h-2 w-2 rounded-full bg-current" />
                ) : null}
              </div>
              {/* Line */}
              {!isLast && (
                <div
                  className={cn(
                    "w-0.5 flex-1 min-h-[24px]",
                    isCompleted ? "bg-green-500" : "border-l-2 border-dashed border-muted-foreground/30"
                  )}
                />
              )}
            </div>
            {/* Label + timestamp */}
            <div className={cn("pb-6", isLast && "pb-0")}>
              <p
                className={cn(
                  "text-sm leading-7",
                  isCompleted && "text-muted-foreground",
                  isCurrent && "font-semibold text-foreground",
                  isFuture && "text-muted-foreground/60"
                )}
              >
                {step.label}
              </p>
              {(isCompleted || isCurrent) && ts && (
                <p className="text-xs text-muted-foreground">
                  {formatTimestamp(ts)}
                </p>
              )}
            </div>
          </div>
        );
      })}

      {isReturned && (
        <div className="flex gap-3 mt-2">
          <div className="flex flex-col items-center">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-red-500 bg-red-500 text-white shrink-0">
              <span className="text-xs font-bold">!</span>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-red-600 dark:text-red-400 leading-7">
              Returned
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
