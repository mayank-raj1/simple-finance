"use client";

import { useState } from "react";
import { Compass, LogOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { DEMO_USER_DISPLAY_NAME } from "@/lib/demo/config";
import { resetDemoData } from "@/lib/demo/demoStore";
import { startDemoTour, useDemoTourState } from "@/lib/demo/tourState";

/** Slim strip shown above every dashboard page in demo deployments. */
export function DemoBar() {
  const { logOut } = useAuth();
  const tour = useDemoTourState();
  const [confirmReset, setConfirmReset] = useState(false);
  const tourRunning = tour.status === "running";

  const handleReset = () => {
    resetDemoData();
    // Hooks fetch on mount, so reload to show fresh data everywhere.
    window.location.assign("/");
  };

  return (
    <>
      <div
        data-tour="demo-bar"
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-2 text-sm text-emerald-50 lg:mb-5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-300/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Demo
          </span>
          <span className="hidden truncate text-emerald-50/70 sm:inline">
            You&apos;re exploring sample data for {DEMO_USER_DISPLAY_NAME}. Nothing here is real.
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-emerald-50 hover:bg-emerald-300/10 hover:text-white"
            disabled={tourRunning}
            onClick={() => startDemoTour(0)}
          >
            <Compass className="h-4 w-4" />
            <span className="hidden sm:inline">
              {tour.status === "idle" ? "Take the tour" : "Restart tour"}
            </span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-emerald-50 hover:bg-emerald-300/10 hover:text-white"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Reset demo</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-emerald-50 hover:bg-emerald-300/10 hover:text-white"
            onClick={() => void logOut()}
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Exit</span>
          </Button>
        </div>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset the demo?</DialogTitle>
            <DialogDescription>
              This discards everything you changed and restores the original sample data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Reset demo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
