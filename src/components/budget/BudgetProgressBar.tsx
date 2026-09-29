"use client";

import { cn } from "@/lib/utils";

interface BudgetProgressBarProps {
  utilization: number; // 0..N
}

export function BudgetProgressBar({ utilization }: BudgetProgressBarProps) {
  const percent = Math.min(utilization * 100, 200);
  const colorClass =
    utilization > 1
      ? "bg-[color:var(--dashboard-negative)]"
      : utilization >= 0.7
        ? "bg-[color:var(--dashboard-warning)]"
        : "bg-[color:var(--dashboard-positive)]";

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/[0.05] bg-white/[0.06]">
      <div
        className={cn("h-full rounded-full transition-all duration-700", colorClass)}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
