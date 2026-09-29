"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBudget } from "@/lib/hooks/useBudget";
import { BudgetCategoryRow } from "@/components/budget/BudgetCategoryRow";
import { MonthSelector } from "@/components/budget/MonthSelector";
import { toast } from "sonner";
import Link from "next/link";

type DraftMap = Record<string, number>;

export default function BudgetEditPage() {
  const { budget, month, setMonth, loading, saveBudgetAmounts } = useBudget(undefined, {
    useSavedPlanTargets: false,
  });
  const [draft, setDraft] = useState<DraftMap>({});
  const [saving, setSaving] = useState(false);

  const allEditable = useMemo(() => {
    if (!budget) return [];
    return [
      ...budget.categories.fixed,
      ...budget.categories.variable,
      ...budget.categories.financial,
    ];
  }, [budget]);

  const nextTotal = useMemo(() => {
    if (!budget) return 0;
    return allEditable.reduce((sum, item) => {
      const next = draft[item.category.id];
      const cents = next !== undefined ? Math.max(0, Math.round(next * 100)) : item.budgeted;
      return sum + cents;
    }, 0);
  }, [allEditable, budget, draft]);

  const income = budget?.income || 0;
  const showIncomeWarning = income > 0 && nextTotal > income;

  const handleBudgetChange = (categoryId: string, dollars: number) => {
    setDraft((prev) => ({ ...prev, [categoryId]: dollars }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await saveBudgetAmounts(draft);
      toast.success("Budget allocations updated.");
      setDraft({});
    } catch (error) {
      console.error("Failed to update budget amounts:", error);
      toast.error("Failed to update budget allocations.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !budget) {
    return (
      <div className="space-y-6">
        <PageHeader title="Budget Defaults" description="Manual fallback category targets" />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 rounded-full border-b-2 border-primary animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budget Defaults"
        description="Set manual category defaults used when no monthly plan is saved"
        actions={<MonthSelector value={month} onChange={setMonth} />}
      />

      {showIncomeWarning && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
          Total default budget exceeds this month&apos;s income.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Manual Category Defaults</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {allEditable.map((item) => (
            <BudgetCategoryRow
              key={item.category.id}
              item={item}
              editable
              onBudgetChange={handleBudgetChange}
            />
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" asChild>
          <Link href="/budget">Cancel</Link>
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Defaults"}
        </Button>
      </div>
    </div>
  );
}
