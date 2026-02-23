"use client";

import { cn } from "@/lib/utils";

interface BudgetProgressBarProps {
  utilization: number; // 0..N
}

export function BudgetProgressBar({ utilization }: BudgetProgressBarProps) {
  const percent = Math.min(utilization * 100, 200);
  const colorClass =
    utilization > 1 ? "bg-red-500" : utilization >= 0.7 ? "bg-amber-500" : "bg-green-500";

  return (
    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
      <div className={cn("h-full transition-all", colorClass)} style={{ width: `${percent}%` }} />
    </div>
  );
}
