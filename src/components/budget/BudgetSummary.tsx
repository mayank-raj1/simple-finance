"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { BudgetCalculationResult } from "@/lib/types/budget";
import { BudgetProgressBar } from "./BudgetProgressBar";

interface BudgetSummaryProps {
  budget: BudgetCalculationResult;
}

export function BudgetSummary({ budget }: BudgetSummaryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Budget Overview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Overall Utilization</span>
            <span className="font-medium">{(budget.overallUtilization * 100).toFixed(0)}%</span>
          </div>
          <BudgetProgressBar utilization={budget.overallUtilization} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Income</p>
            <p className="font-semibold">
              <MoneyDisplay amount={budget.income} />
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Budgeted</p>
            <p className="font-semibold">
              <MoneyDisplay amount={budget.totalBudgeted} />
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Spent</p>
            <p className="font-semibold">
              <MoneyDisplay amount={budget.totalSpent} />
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Remaining</p>
            <p className={budget.remaining >= 0 ? "font-semibold text-green-600" : "font-semibold text-red-600"}>
              <MoneyDisplay amount={budget.remaining} />
            </p>
          </div>
        </div>

        {budget.exceedsIncome && (
          <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
            Total category budgets exceed this month&apos;s income.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
