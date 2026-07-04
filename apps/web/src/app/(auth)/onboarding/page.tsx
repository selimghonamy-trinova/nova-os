"use client";

import { Card } from "@/components/ui/card";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-2 text-center">
        <h1 className="text-xl font-semibold">Let&apos;s connect your data</h1>
        <p className="text-sm text-muted-foreground">
          The onboarding wizard is coming soon.
        </p>
      </Card>
    </div>
  );
}
