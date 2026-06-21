"use client";

import * as React from "react";
import { subDays, format } from "date-fns";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsAds } from "@/lib/hooks/use-analytics";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdsPage() {
  const today = new Date();
  const params = {
    from: format(subDays(today, 29), "yyyy-MM-dd"),
    to: format(today, "yyyy-MM-dd"),
  };

  const { data, isLoading, error } = useAnalyticsAds(params);

  // --- Loading state ---

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Ads Performance</h1>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  // --- Error state ---

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Ads Performance</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-sm text-destructive">
              Failed to load ads data. Please try again later.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // --- Empty state (Meta not connected) ---

  const campaigns = data?.campaigns ?? [];

  if (campaigns.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Ads Performance</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-lg font-medium">Connect Meta Ads to see campaign data</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Go to Settings &gt; Integrations to connect your Meta Business account.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // If campaigns ever become non-empty in the future, render a placeholder.
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Ads Performance</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {campaigns.length} campaign{campaigns.length !== 1 ? "s" : ""} found.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
