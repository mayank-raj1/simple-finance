"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthSelector } from "@/components/budget/MonthSelector";
import { BudgetSummary } from "@/components/budget/BudgetSummary";
import { BudgetCategoryRow } from "@/components/budget/BudgetCategoryRow";
import { useBudget } from "@/lib/hooks/useBudget";
import { BudgetCalculationResult, BudgetCategoryCalculation } from "@/lib/types/budget";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { Pencil } from "lucide-react";

function GroupSection({
  title,
  items,
}: {
  title: string;
  items: BudgetCategoryCalculation[];
}) {
  if (!items || items.length === 0) {
    return null;
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.map((item) => (
          <BudgetCategoryRow key={item.category.id} item={item} />
        ))}
      </CardContent>
    </Card>
  );
}

function UnbudgetedSpendingCard({
  budget,
}: {
  budget: BudgetCalculationResult | null;
}) {
  if (!budget || budget.unbudgeted.length === 0) {
    return null;
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Unbudgeted Spending</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {budget.unbudgeted.map((item) => (
          <div
            key={item.category.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.category.color }}
              />
              <span className="truncate text-sm text-white">{item.category.name}</span>
            </div>
            <MoneyDisplay amount={item.spent} className="shrink-0 font-medium text-danger" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function BudgetPage() {
  const { budget, month, setMonth, loading } = useBudget();

  if (loading || !budget) {
    return (
      <div className="space-y-6">
        <PageHeader title="Budget" description="Plan vs actual spending" />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 rounded-full border-b-2 border-primary animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budget"
        description="Plan-vs-actual progress by category"
        actions={
          <div className="flex items-center gap-2">
            <MonthSelector value={month} onChange={setMonth} />
            <Button asChild>
              <Link href="/budget/edit">
                <Pencil className="mr-2 h-4 w-4" />
                Edit Budgets
              </Link>
            </Button>
          </div>
        }
      />

      <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-5 xl:space-y-0">
        <div className="min-w-0 space-y-5">
          <GroupSection title="Fixed" items={budget.categories.fixed} />
          <GroupSection title="Variable" items={budget.categories.variable} />
          <GroupSection title="Financial" items={budget.categories.financial} />
        </div>

        <div className="space-y-5 xl:sticky xl:top-5">
          <BudgetSummary budget={budget} />
          <UnbudgetedSpendingCard budget={budget} />
        </div>
      </div>
    </div>
  );
}
