"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "./useCategories";
import { getTransactions } from "@/lib/services/transactionService";
import { getMonthlyIncome } from "@/lib/services/incomeService";
import { updateCategory } from "@/lib/services/categoryService";
import { BudgetCalculationResult } from "@/lib/types/budget";
import { calculateBudgetForMonth } from "@/lib/services/budgetCalculationService";
import { getBudgetPlan } from "@/lib/services/budgetPlanService";

interface UseBudgetResult {
  budget: BudgetCalculationResult | null;
  loading: boolean;
  error: Error | null;
  month: Date;
  setMonth: (next: Date) => void;
  refresh: () => Promise<void>;
  saveBudgetAmounts: (updates: Record<string, number>) => Promise<void>;
}

interface UseBudgetOptions {
  useSavedPlanTargets?: boolean;
}

export function useBudget(
  initialMonth: Date = new Date(),
  options: UseBudgetOptions = {}
): UseBudgetResult {
  const { user } = useAuth();
  const { categories, refetch: refetchCategories } = useCategories();
  const [budget, setBudget] = useState<BudgetCalculationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [month, setMonth] = useState<Date>(initialMonth);

  useEffect(() => {
    const nextMonth = new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1);
    if (month.getFullYear() !== nextMonth.getFullYear() || month.getMonth() !== nextMonth.getMonth()) {
      setMonth(nextMonth);
    }
  }, [initialMonth, month]);

  const monthKey = useMemo(() => format(month, "yyyy-MM"), [month]);
  const useSavedPlanTargets = options.useSavedPlanTargets ?? true;

  const refresh = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
      const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);

      const [transactions, income, budgetPlan] = await Promise.all([
        getTransactions(user.uid, { startDate, endDate }, 10000),
        getMonthlyIncome(user.uid, monthKey),
        useSavedPlanTargets ? getBudgetPlan(user.uid, monthKey) : Promise.resolve(null),
      ]);

      const calculation = calculateBudgetForMonth(
        month,
        categories,
        transactions,
        income?.amount || 0,
        budgetPlan
      );
      setBudget(calculation);
      setError(null);
    } catch (fetchError) {
      setError(fetchError as Error);
    } finally {
      setLoading(false);
    }
  }, [categories, month, monthKey, useSavedPlanTargets, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveBudgetAmounts = useCallback(
    async (updates: Record<string, number>) => {
      if (!user) {
        throw new Error("Not authenticated");
      }

      const updateEntries = Object.entries(updates);
      await Promise.all(
        updateEntries.map(([categoryId, budgetAmount]) =>
          updateCategory(user.uid, categoryId, {
            budgetAmount: Math.max(0, budgetAmount),
          })
        )
      );

      await refetchCategories();
      await refresh();
    },
    [refetchCategories, refresh, user]
  );

  return {
    budget,
    loading,
    error,
    month,
    setMonth,
    refresh,
    saveBudgetAmounts,
  };
}
