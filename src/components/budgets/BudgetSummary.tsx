"use client";

import { BudgetWithActuals } from "@/lib/types/budget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TrendingUp, TrendingDown, DollarSign, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

interface BudgetSummaryProps {
  budget: BudgetWithActuals;
}

export function BudgetSummary({ budget }: BudgetSummaryProps) {
  const totalBudgeted = budget.allocations.reduce(
    (sum, allocation) => sum + allocation.amount,
    0
  );

  const remaining = budget.expectedIncome - budget.actualExpenses;
  const incomeVariance = budget.actualIncome - budget.expectedIncome;
  const expenseVariance = totalBudgeted - budget.actualExpenses;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Expected Income vs Actual Income */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Income</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="text-2xl font-bold">
              <MoneyDisplay amount={budget.actualIncome} />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Expected:</span>
              <MoneyDisplay amount={budget.expectedIncome} />
            </div>
            {incomeVariance !== 0 && (
              <div
                className={cn(
                  "text-xs font-medium",
                  incomeVariance > 0
                    ? "text-success"
                    : "text-danger"
                )}
              >
                {incomeVariance > 0 ? "+" : ""}
                <MoneyDisplay amount={incomeVariance} /> variance
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Total Budgeted vs Actual Expenses */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Expenses</CardTitle>
          <TrendingDown className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="text-2xl font-bold">
              <MoneyDisplay amount={budget.actualExpenses} />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Budgeted:</span>
              <MoneyDisplay amount={totalBudgeted} />
            </div>
            {expenseVariance !== 0 && (
              <div
                className={cn(
                  "text-xs font-medium",
                  expenseVariance > 0
                    ? "text-success"
                    : "text-danger"
                )}
              >
                {expenseVariance > 0 ? "" : "+"}
                <MoneyDisplay amount={Math.abs(expenseVariance)} />{" "}
                {expenseVariance > 0 ? "under" : "over"}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Remaining */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Remaining</CardTitle>
          <Wallet className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div
              className={cn(
                "text-2xl font-bold",
                remaining >= 0
                  ? "text-success"
                  : "text-danger"
              )}
            >
              <MoneyDisplay amount={Math.abs(remaining)} />
            </div>
            <p className="text-xs text-muted-foreground">
              {remaining >= 0 ? "Available" : "Deficit"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Budget Health */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Budget Health</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="text-2xl font-bold">
              {totalBudgeted > 0
                ? Math.min((budget.actualExpenses / totalBudgeted) * 100, 100).toFixed(
                  0
                )
                : 0}
              %
            </div>
            <p className="text-xs text-muted-foreground">Budget used</p>
            {budget.actualExpenses > totalBudgeted && (
              <p className="text-xs text-danger font-medium">
                Over budget
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
