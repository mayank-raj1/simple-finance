"use client";

import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { cn } from "@/lib/utils";

interface BudgetProgressProps {
  categoryName: string;
  color: string;
  allocated: number; // In cents
  actual: number; // In cents
}

export function BudgetProgress({
  categoryName,
  color,
  allocated,
  actual,
}: BudgetProgressProps) {
  const percentage = allocated > 0 ? Math.min((actual / allocated) * 100, 100) : 0;
  const isOverBudget = actual > allocated;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
          <span className="text-sm font-medium">{categoryName}</span>
        </div>
        <div className="text-sm">
          <MoneyDisplay amount={actual} className="font-medium" /> of{" "}
          <MoneyDisplay amount={allocated} className="text-muted-foreground" />
        </div>
      </div>

      <div className="space-y-1">
        <div className="h-2 bg-surface-inset rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full transition-all",
              isOverBudget
                ? "bg-red-500"
                : percentage > 90
                  ? "bg-yellow-500"
                  : "bg-green-500"
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
        {isOverBudget && (
          <p className="text-xs text-danger">
            Over budget by <MoneyDisplay amount={actual - allocated} />
          </p>
        )}
        {!isOverBudget && percentage > 90 && (
          <p className="text-xs text-warning">
            {percentage.toFixed(0)}% of budget used
          </p>
        )}
      </div>
    </div>
  );
}
