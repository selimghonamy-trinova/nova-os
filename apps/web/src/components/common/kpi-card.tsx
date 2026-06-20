"use client";

import { type LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

interface KpiCardProps {
  title: string;
  value: string;
  change?: number;
  trend?: "up" | "down" | "flat";
  icon?: LucideIcon;
  sparklineData?: number[];
}

const trendConfig = {
  up: {
    icon: TrendingUp,
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-500/10",
  },
  down: {
    icon: TrendingDown,
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-500/10",
  },
  flat: {
    icon: Minus,
    color: "text-muted-foreground",
    bg: "bg-muted",
  },
};

function MiniSparkline({ data, trend }: { data: number[]; trend: "up" | "down" | "flat" }) {
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const h = 24;
  const w = 60;
  const step = w / (data.length - 1);

  const points = data
    .map((v, i) => `${i * step},${h - ((v - min) / range) * h}`)
    .join(" ");

  const color =
    trend === "up" ? "#22c55e" : trend === "down" ? "#ef4444" : "#9ca3af";

  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KpiCard({
  title,
  value,
  change,
  trend = "flat",
  icon: Icon,
  sparklineData,
}: KpiCardProps) {
  const trendInfo = trendConfig[trend];
  const TrendIcon = trendInfo.icon;

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-2">{value}</p>
            {change !== undefined && (
              <div className="mt-2 flex items-center gap-1">
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold",
                    trendInfo.bg,
                    trendInfo.color
                  )}
                >
                  <TrendIcon className="h-3 w-3" />
                  {Math.abs(change).toFixed(1)}%
                </span>
                <span className="text-xs text-muted-foreground">vs last period</span>
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0 ml-3">
            {Icon && (
              <div className="rounded-lg bg-muted p-2.5">
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
            {sparklineData && sparklineData.length > 1 && (
              <MiniSparkline data={sparklineData} trend={trend} />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
