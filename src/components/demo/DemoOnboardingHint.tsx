"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_USER_DISPLAY_NAME } from "@/lib/demo/config";

interface DemoOnboardingHintProps {
  disabled?: boolean;
  onSkip: () => void;
}

/** Demo-only note above the onboarding survey explaining the pre-filled answers. */
export function DemoOnboardingHint({ disabled, onSkip }: DemoOnboardingHintProps) {
  return (
    <div className="flex flex-col gap-2 border-b border-white/[0.08] pb-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <p className="leading-6 text-white/60">
        <span className="font-medium text-emerald-200">Demo · </span>
        {DEMO_USER_DISPLAY_NAME}&apos;s answers are filled in. Click <b className="text-white">Next</b>{" "}
        through the steps, or skip to the guided tour.
      </p>
      <Button
        className="shrink-0 self-start sm:self-auto"
        disabled={disabled}
        onClick={onSkip}
        size="sm"
        variant="ghost"
      >
        Skip to the tour
        <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
