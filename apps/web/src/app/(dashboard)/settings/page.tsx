"use client";

import * as React from "react";
import { Building2, Check, Pencil, X, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrg } from "@/lib/hooks/use-settings";
import { formatRelativeDate } from "@/lib/utils";

export default function SettingsOrgPage() {
  const { data: org, isLoading, isError, error } = useOrg();

  const orgName = org?.name ?? org?.orgName ?? "—";
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [localName, setLocalName] = React.useState<string | null>(null);

  // Sync local name when org loads
  React.useEffect(() => {
    if (org && localName === null) {
      setLocalName(org.name ?? org.orgName ?? "");
    }
  }, [org, localName]);

  const displayName = localName ?? orgName;

  function save() {
    setLocalName(draft);
    setEditing(false);
  }

  function cancel() {
    setDraft(displayName);
    setEditing(false);
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Organization</h1>
          <p className="text-muted-foreground text-sm">
            Manage your organization settings.
          </p>
        </div>
        <Card className="max-w-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-5 w-24" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Organization</h1>
          <p className="text-muted-foreground text-sm">
            Manage your organization settings.
          </p>
        </div>
        <Card className="max-w-xl">
          <CardContent className="p-6">
            <p className="text-sm text-destructive">
              Failed to load organization data: {error?.message ?? "Unknown error"}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Organization</h1>
        <p className="text-muted-foreground text-sm">
          Manage your organization settings.
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="h-8 text-base font-semibold"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") save();
                      if (e.key === "Escape") cancel();
                    }}
                  />
                  <Button variant="ghost" size="icon" onClick={save} className="h-8 w-8">
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={cancel} className="h-8 w-8">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">{displayName}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => {
                      setDraft(displayName);
                      setEditing(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
              <CardDescription className="text-xs mt-0.5">
                Organization ID: {org?.id ?? org?.orgId ?? "—"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="mt-1">
                <Badge variant={org?.status === "active" ? "success" : "secondary"}>
                  {org?.status
                    ? String(org.status).charAt(0).toUpperCase() + String(org.status).slice(1)
                    : "Active"}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Created</dt>
              <dd className="mt-1 font-medium">
                {org?.createdAt
                  ? new Date(org.createdAt).toLocaleDateString("en-EG", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "—"}
              </dd>
            </div>
            {org?.plan && (
              <div>
                <dt className="text-muted-foreground">Plan</dt>
                <dd className="mt-1 font-medium">{org.plan}</dd>
              </div>
            )}
            {org?.teamMembers !== undefined && (
              <div>
                <dt className="text-muted-foreground">Team Members</dt>
                <dd className="mt-1 font-medium">{org.teamMembers}</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
