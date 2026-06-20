"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";

interface MonthSelectorProps {
  value: Date;
  onChange: (next: Date) => void;
}

export function MonthSelector({ value, onChange }: MonthSelectorProps) {
  const nextMonth = new Date(value.getFullYear(), value.getMonth() + 1, 1);
  const canMoveForward = nextMonth <= new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const moveBy = (delta: number) => {
    onChange(new Date(value.getFullYear(), value.getMonth() + delta, 1));
  };

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={() => moveBy(-1)}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div className="min-w-[150px] rounded-lg border border-white/10 bg-white/[0.035] px-3 py-2 text-center text-sm font-medium">
        {format(value, "MMMM yyyy")}
      </div>
      <Button
        variant="outline"
        size="icon"
        onClick={() => moveBy(1)}
        disabled={!canMoveForward}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
