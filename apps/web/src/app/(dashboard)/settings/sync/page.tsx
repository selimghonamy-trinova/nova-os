"use client";

import * as React from "react";
import {
  Store,
  Truck,
  BarChart3,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { cn, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useSyncLogs } from "@/lib/hooks/use-settings";

/* ---------- Types ---------- */

interface SyncLog {
  id: string;
  source: "shopify" | "bosta" | "meta";
  syncType: "webhook" | "poll" | "backfill";
  status: "completed" | "failed" | "in_progress";
  recordsProcessed: number;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  duration: string;
}

/* ---------- Source config ---------- */

const sourceConfig = {
  shopify: {
    label: "Shopify",
    icon: Store,
    badgeClass: "bg-green-500/15 text-green-700 dark:text-green-400",
    dotClass: "bg-green-500",
    syncMethod: "Real-time (webhooks)",
    recordLabel: "events",
  },
  bosta: {
    label: "Bosta",
    icon: Truck,
    badgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    dotClass: "bg-blue-500",
    syncMethod: "Every 15 min",
    recordLabel: "shipments",
  },
  meta: {
    label: "Meta",
    icon: BarChart3,
    badgeClass: "bg-purple-500/15 text-purple-700 dark:text-purple-400",
    dotClass: "bg-purple-500",
    syncMethod: "Every 15 min",
    recordLabel: "insights",
  },
} as const;

type SourceKey = keyof typeof sourceConfig;

const syncTypeConfig = {
  webhook: { label: "Webhook", variant: "outline" as const },
  poll: { label: "Poll", variant: "secondary" as const },
  backfill: { label: "Backfill", variant: "default" as const },
};

/* ---------- Derived summary ---------- */

function getSyncSummary(logs: SyncLog[]) {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const summaries: Record<SourceKey, {
    lastSync: string | null;
    recordsToday: number;
    errorsToday: number;
    status: "active" | "delayed" | "error";
  }> = {
    shopify: { lastSync: null, recordsToday: 0, errorsToday: 0, status: "active" },
    bosta: { lastSync: null, recordsToday: 0, errorsToday: 0, status: "active" },
    meta: { lastSync: null, recordsToday: 0, errorsToday: 0, status: "active" },
  };

  for (const log of logs) {
    const src = summaries[log.source];
    if (!src) continue;
    const startedAt = new Date(log.startedAt);

    if (!src.lastSync || startedAt > new Date(src.lastSync)) {
      src.lastSync = log.startedAt;
    }

    if (startedAt >= todayStart) {
      src.recordsToday += Number(log.recordsProcessed);
      if (log.status === "failed") src.errorsToday++;
    }
  }

  for (const key of Object.keys(summaries) as SourceKey[]) {
    const src = summaries[key];
    if (src.errorsToday > 2) {
      src.status = "error";
    } else if (src.errorsToday > 0) {
      src.status = "delayed";
    }
  }

  return summaries;
}

/* ---------- Webhook health (Shopify-only, static) ---------- */

const webhookHealth = {
  events: [
    { topic: "orders/create", count: 28 },
    { topic: "orders/updated", count: 15 },
    { topic: "products/update", count: 4 },
    { topic: "refunds/create", count: 0 },
  ],
  dlqDepth: 0,
  hmacFailures: 0,
};

/* ---------- Page ---------- */

export default function SyncMonitoringPage() {
  const { data: syncResponse, isLoading, isError, error } = useSyncLogs();

  const syncLogs: SyncLog[] = React.useMemo(() => {
    if (!syncResponse) return [];
    const raw = Array.isArray(syncResponse) ? syncResponse : (syncResponse as any)?.data ?? [];
    return raw as SyncLog[];
  }, [syncResponse]);

  const [sourceFilter, setSourceFilter] = React.useState<"all" | SourceKey>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "completed" | "failed">("all");
  const [forceSyncing, setForceSyncing] = React.useState<Record<string, boolean>>({});
  const [toast, setToast] = React.useState<string | null>(null);

  const summary = React.useMemo(() => getSyncSummary(syncLogs), [syncLogs]);

  const filteredLogs = React.useMemo(() => {
    let logs = syncLogs;
    if (sourceFilter !== "all") {
      logs = logs.filter((l) => l.source === sourceFilter);
    }
    if (statusFilter !== "all") {
      logs = logs.filter((l) => l.status === statusFilter);
    }
    return logs.slice(0, 50);
  }, [syncLogs, sourceFilter, statusFilter]);

  function handleForceSync(source: SourceKey) {
    setForceSyncing((prev) => ({ ...prev, [source]: true }));
    setTimeout(() => {
      setForceSyncing((prev) => ({ ...prev, [source]: false }));
      setToast(`${sourceConfig[source].label} sync triggered`);
      setTimeout(() => setToast(null), 3000);
    }, 1500);
  }

  function handleRetry(logId: string) {
    setToast("Retry triggered");
    setTimeout(() => setToast(null), 3000);
  }

  const statusDot = (status: "active" | "delayed" | "error") => {
    const colors = {
      active: "bg-green-500",
      delayed: "bg-yellow-500",
      error: "bg-red-500",
    };
    const labels = { active: "Active", delayed: "Delayed", error: "Error" };
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <span className={cn("h-2 w-2 rounded-full", colors[status])} />
        {labels[status]}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sync Monitoring</h1>
          <p className="text-muted-foreground text-sm">
            Monitor data synchronization across all connected services.
          </p>
        </div>
        <div className="flex gap-2">
          {(Object.keys(sourceConfig) as SourceKey[]).map((source) => (
            <Button
              key={source}
              variant="outline"
              size="sm"
              disabled={forceSyncing[source]}
              onClick={() => handleForceSync(source)}
            >
              {forceSyncing[source] ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              )}
              Force Sync: {sourceConfig[source].label}
            </Button>
          ))}
        </div>
      </div>

      {/* Sync Status Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(sourceConfig) as SourceKey[]).map((source) => {
          const config = sourceConfig[source];
          const Icon = config.icon;
          const s = summary[source];
          const nextSync =
            source === "shopify"
              ? "Real-time (webhooks)"
              : "In 7 min";

          return (
            <Card key={source}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", config.badgeClass)}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold">{config.label}</p>
                      {statusDot(s.status)}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Last sync</dt>
                    <dd className="font-medium mt-0.5">
                      {s.lastSync ? formatRelativeDate(s.lastSync) : "Never"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Next sync</dt>
                    <dd className="font-medium mt-0.5">{nextSync}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Records today</dt>
                    <dd className="font-medium mt-0.5">
                      {s.recordsToday} {config.recordLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Errors today</dt>
                    <dd className={cn("font-medium mt-0.5", s.errorsToday > 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400")}>
                      {s.errorsToday}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Sync Log Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Sync Log</CardTitle>
            <div className="flex items-center gap-3">
              <Tabs value={sourceFilter} onValueChange={(v) => setSourceFilter(v as typeof sourceFilter)}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="shopify">Shopify</TabsTrigger>
                  <TabsTrigger value="bosta">Bosta</TabsTrigger>
                  <TabsTrigger value="meta">Meta</TabsTrigger>
                </TabsList>
              </Tabs>
              <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="completed">Success</TabsTrigger>
                  <TabsTrigger value="failed">Failed</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p className="text-sm text-destructive text-center py-8">
              Failed to load sync logs: {error?.message ?? "Unknown error"}
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Records</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                    <TableHead>Error</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        No sync logs yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredLogs.map((log) => {
                      const src = sourceConfig[log.source];
                      const st = syncTypeConfig[log.syncType] ?? { label: log.syncType, variant: "outline" as const };
                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                            {formatRelativeDate(log.startedAt)}
                          </TableCell>
                          <TableCell>
                            <Badge className={cn("gap-1", src?.badgeClass)} variant="outline">
                              {src?.label ?? log.source}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={st.variant}>{st.label}</Badge>
                          </TableCell>
                          <TableCell>
                            {log.status === "completed" && (
                              <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 text-sm">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Success
                              </span>
                            )}
                            {log.status === "failed" && (
                              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 text-sm">
                                <XCircle className="h-3.5 w-3.5" />
                                Failed
                              </span>
                            )}
                            {log.status === "in_progress" && (
                              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 text-sm">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                In Progress
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {Number(log.recordsProcessed)}
                          </TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground">
                            {log.duration}
                          </TableCell>
                          <TableCell className="max-w-[200px]">
                            {log.errorMessage ? (
                              <span
                                className="text-sm text-red-600 dark:text-red-400 truncate block"
                                title={log.errorMessage}
                              >
                                {log.errorMessage}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-sm">&mdash;</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {log.status === "failed" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => handleRetry(log.id)}
                              >
                                Retry
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Webhook Health -- Shopify */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Webhook Health (Shopify)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-3">
            {/* Events by topic */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">Events received today</p>
              <div className="space-y-2">
                {webhookHealth.events.map((evt) => (
                  <div key={evt.topic} className="flex items-center justify-between text-sm">
                    <code className="text-xs bg-muted px-2 py-0.5 rounded font-mono">{evt.topic}</code>
                    <span className="font-medium">{evt.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* DLQ Depth */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">DLQ Depth</p>
              <p className={cn(
                "text-3xl font-bold",
                webhookHealth.dlqDepth > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-green-600 dark:text-green-400"
              )}>
                {webhookHealth.dlqDepth}
              </p>
              {webhookHealth.dlqDepth > 0 && (
                <div className="flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  Messages queued for retry
                </div>
              )}
            </div>

            {/* HMAC Failures */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">HMAC Failures</p>
              <p className={cn(
                "text-3xl font-bold",
                webhookHealth.hmacFailures > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-green-600 dark:text-green-400"
              )}>
                {webhookHealth.hmacFailures}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border bg-background px-4 py-3 shadow-lg animate-in slide-in-from-bottom-5">
          <p className="text-sm font-medium">{toast}</p>
        </div>
      )}
    </div>
  );
}
