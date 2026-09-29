"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  BudgetCutGoal,
  BudgetPlan,
  GeneratedBudgetAssessmentResult,
} from "@/lib/types/budget";
import { generateBudgetAssessment } from "@/lib/services/budgetCoachService";
import {
  getBudgetPlan,
  saveBudgetPlan,
  updateBudgetCutGoal,
} from "@/lib/services/budgetPlanService";
import { toBudgetMonthKey } from "@/lib/services/budgetCoachEngine";

interface UseBudgetCoachResult {
  activePlan: BudgetPlan | null;
  generated: GeneratedBudgetAssessmentResult | null;
  savedPlan: BudgetPlan | null;
  hasSavedPlan: boolean;
  loading: boolean;
  saving: boolean;
  error: Error | null;
  month: Date;
  monthKey: string;
  setMonth: (next: Date) => void;
  refresh: () => Promise<void>;
  saveMonthlyPlan: (planOverride?: BudgetPlan) => Promise<BudgetPlan>;
  updateCutGoal: (goalId: string, patch: Partial<BudgetCutGoal>) => Promise<void>;
}

function normalizeMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

export function useBudgetCoach(initialMonth: Date = new Date()): UseBudgetCoachResult {
  const { user } = useAuth();
  const [month, setMonthState] = useState<Date>(() => normalizeMonth(initialMonth));
  const [generated, setGenerated] = useState<GeneratedBudgetAssessmentResult | null>(null);
  const [savedPlan, setSavedPlan] = useState<BudgetPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const monthKey = useMemo(() => toBudgetMonthKey(month), [month]);

  useEffect(() => {
    const nextMonth = normalizeMonth(initialMonth);
    if (
      month.getFullYear() !== nextMonth.getFullYear() ||
      month.getMonth() !== nextMonth.getMonth()
    ) {
      setMonthState(nextMonth);
    }
  }, [initialMonth, month]);

  const setMonth = useCallback((next: Date) => {
    setMonthState(normalizeMonth(next));
  }, []);

  const refresh = useCallback(async () => {
    if (!user) {
      setGenerated(null);
      setSavedPlan(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [nextGenerated, nextSavedPlan] = await Promise.all([
        generateBudgetAssessment(user.uid, month),
        getBudgetPlan(user.uid, monthKey),
      ]);

      setGenerated(nextGenerated);
      setSavedPlan(nextSavedPlan);
      setError(null);
    } catch (fetchError) {
      setError(fetchError as Error);
    } finally {
      setLoading(false);
    }
  }, [month, monthKey, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const activePlan = savedPlan ?? generated?.generatedPlan ?? null;

  const saveMonthlyPlan = useCallback(async (planOverride?: BudgetPlan): Promise<BudgetPlan> => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    const planToSave = planOverride ?? activePlan;
    if (!planToSave) {
      throw new Error("No budget plan is available to save.");
    }

    const acceptedPlan: BudgetPlan = {
      ...planToSave,
      id: monthKey,
      monthKey,
      status: "accepted",
      source: planToSave.source || "generated",
    };

    setSaving(true);
    try {
      await saveBudgetPlan(user.uid, acceptedPlan);
      setSavedPlan(acceptedPlan);
      return acceptedPlan;
    } finally {
      setSaving(false);
    }
  }, [activePlan, monthKey, user]);

  const updateCutGoal = useCallback(
    async (goalId: string, patch: Partial<BudgetCutGoal>) => {
      if (!user) {
        throw new Error("Not authenticated");
      }

      const planForUpdate = savedPlan ?? (await saveMonthlyPlan());

      await updateBudgetCutGoal(user.uid, planForUpdate.monthKey, goalId, patch);
      setSavedPlan((current) => {
        const basePlan = current ?? planForUpdate;

        return {
          ...basePlan,
          cutGoals: basePlan.cutGoals.map((goal) =>
            goal.id === goalId ? { ...goal, ...patch, id: goal.id } : goal
          ),
        };
      });
    },
    [saveMonthlyPlan, savedPlan, user]
  );

  return {
    activePlan,
    generated,
    savedPlan,
    hasSavedPlan: Boolean(savedPlan),
    loading,
    saving,
    error,
    month,
    monthKey,
    setMonth,
    refresh,
    saveMonthlyPlan,
    updateCutGoal,
  };
}
