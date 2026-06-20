"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export type IntegrationStatus = "connected" | "disconnected" | "error";

export interface IntegrationCardProps {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  status: IntegrationStatus;
  onConnect?: () => void;
  onDisconnect?: () => void;
  /** Brand color hint for the icon container */
  brandColor?: string;
  /** Content to display when connected (shop domain, account, etc.) */
  connectedDetails?: string;
  /** Last sync time string */
  lastSync?: string;
  /** Additional children rendered inside the card body */
  children?: React.ReactNode;
}

const statusConfig: Record<
  IntegrationStatus,
  { label: string; variant: "success" | "secondary" | "destructive" }
> = {
  connected: { label: "Connected", variant: "success" },
  disconnected: { label: "Not Connected", variant: "secondary" },
  error: { label: "Error", variant: "destructive" },
};

export function IntegrationCard({
  name,
  icon: Icon,
  description,
  status,
  onConnect,
  onDisconnect,
  brandColor,
  connectedDetails,
  lastSync,
  children,
}: IntegrationCardProps) {
  const config = statusConfig[status];

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-lg",
                brandColor ?? "bg-muted"
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">{name}</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {description}
              </CardDescription>
            </div>
          </div>
          <Badge variant={config.variant}>{config.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {status === "connected" && (
          <div className="space-y-1">
            {connectedDetails && (
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                <span className="text-muted-foreground">{connectedDetails}</span>
              </div>
            )}
            {lastSync && (
              <p className="text-xs text-muted-foreground pl-6">
                Last sync: {lastSync}
              </p>
            )}
          </div>
        )}

        {status === "error" && (
          <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4" />
            <span>Connection failed. Please reconnect.</span>
          </div>
        )}

        {children}

        <div className="flex gap-2 pt-1">
          {status === "connected" ? (
            <>
              <Button variant="outline" size="sm" onClick={onConnect}>
                Reconnect
              </Button>
              <Button variant="ghost" size="sm" onClick={onDisconnect}>
                Disconnect
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={onConnect}>
              {status === "error" ? "Reconnect" : "Connect"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
