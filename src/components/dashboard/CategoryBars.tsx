"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBudget } from "@/lib/hooks/useBudget";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";

export function CategoryBars() {
  const { budget, loading } = useBudget();

  if (loading || !budget) {
    return (
      <Card className="bg-container shadow-border-xs">
        <CardHeader>
          <CardTitle className="text-base">Budget Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-9 animate-pulse rounded bg-muted" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const expenseCategories = [
    ...budget.categories.fixed,
    ...budget.categories.variable,
    ...budget.categories.financial,
  ].filter((item) => item.category.classification === "expense");

  const onTrackCount = expenseCategories.filter((item) => item.utilization <= 1).length;

  return (
    <Card className="bg-container shadow-border-xs">
      <CardHeader>
        <CardTitle className="text-base">Budget Status</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-md bg-muted/40 px-3 py-2 text-sm">
          {onTrackCount} of {expenseCategories.length} categories on track
        </div>

        {expenseCategories.slice(0, 6).map((item) => {
          const percent = Math.min(item.utilization * 100, 200);
          const color = item.utilization > 1 ? "bg-red-500" : item.utilization >= 0.7 ? "bg-amber-500" : "bg-green-500";
          return (
            <div key={item.category.id} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="truncate">{item.category.name}</span>
                <span>
                  <MoneyDisplay amount={item.spent} /> / <MoneyDisplay amount={item.budgeted} />
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className={`h-full ${color}`} style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
