"use client";

import * as React from "react";
import { Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";

interface PickupFormProps {
  onSuccess?: () => void;
}

export function PickupForm({ onSuccess }: PickupFormProps) {
  const [open, setOpen] = React.useState(false);
  const [toast, setToast] = React.useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOpen(false);
    setToast(true);
    onSuccess?.();
    setTimeout(() => setToast(false), 3000);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm">
            <Truck className="mr-2 h-4 w-4" />
            Request Pickup
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request Pickup</DialogTitle>
            <DialogDescription>
              Schedule a courier pickup for your pending shipments.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pickup-date">Date</Label>
                <Input id="pickup-date" type="date" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="time-slot">Time Slot</Label>
                <Select required>
                  <SelectTrigger id="time-slot">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="morning">Morning (9AM - 12PM)</SelectItem>
                    <SelectItem value="afternoon">Afternoon (12PM - 5PM)</SelectItem>
                    <SelectItem value="evening">Evening (5PM - 9PM)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-person">Contact Person</Label>
              <Input id="contact-person" placeholder="Full name" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" placeholder="+20 1XX XXX XXXX" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" placeholder="Pickup address" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="package-count">Package Count</Label>
              <Input id="package-count" type="number" min={1} defaultValue={1} required />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Pickup Request</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border bg-background px-4 py-3 shadow-lg animate-in slide-in-from-bottom-5">
          <p className="text-sm font-medium">Pickup request submitted successfully!</p>
        </div>
      )}
    </>
  );
}
