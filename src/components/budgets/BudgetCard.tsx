"use client";

import Link from "next/link";
import { BudgetWithActuals } from "@/lib/types/budget";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { cn } from "@/lib/utils";

interface BudgetCardProps {
  budget: BudgetWithActuals;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function BudgetCard({ budget }: BudgetCardProps) {
  const totalAllocated = budget.allocations.reduce(
    (sum, allocation) => sum + allocation.amount,
    0
  );

  const surplus = budget.expectedIncome - budget.actualExpenses;
  const progressPercent = totalAllocated > 0
    ? Math.min((budget.actualExpenses / totalAllocated) * 100, 100)
    : 0;

  const isOverBudget = budget.actualExpenses > totalAllocated;

  return (
    <Link href={`/budgets/${budget.id}`}>
      <Card className="hover:border-primary transition-colors cursor-pointer">
        <CardHeader>
          <CardTitle>
            {MONTH_NAMES[budget.month - 1]} {budget.year}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total Budget</span>
              <MoneyDisplay amount={totalAllocated} />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Actual Spending</span>
              <MoneyDisplay amount={budget.actualExpenses} />
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="h-2 bg-surface-inset rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all",
                  isOverBudget
                    ? "bg-red-500"
                    : progressPercent > 80
                      ? "bg-yellow-500"
                      : "bg-green-500"
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground text-right">
              {progressPercent.toFixed(0)}% of budget used
            </p>
          </div>

          {/* Surplus/Deficit */}
          <div
            className={cn(
              "flex items-center justify-between text-sm font-medium p-2 rounded-md",
              surplus >= 0
                ? "bg-success text-success"
                : "bg-danger text-danger"
            )}
          >
            <span>{surplus >= 0 ? "Surplus" : "Deficit"}</span>
            <MoneyDisplay amount={Math.abs(surplus)} />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
