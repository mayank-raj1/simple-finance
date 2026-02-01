"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getBudgets,
  getBudgetByMonth,
  getBudgetWithActuals,
  createBudget,
  updateBudget,
  deleteBudget,
} from "@/lib/services/budgetService";
import { Budget, BudgetFormData, BudgetWithActuals } from "@/lib/types/budget";

export function useBudgets(year?: number) {
  const { user } = useAuth();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [currentBudget, setCurrentBudget] = useState<BudgetWithActuals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchBudgets = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getBudgets(user.uid, year);
      setBudgets(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user, year]);

  const fetchCurrentBudget = useCallback(async () => {
    if (!user) return;

    try {
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();

      const data = await getBudgetWithActuals(user.uid, currentYear, currentMonth);
      setCurrentBudget(data);
    } catch (err) {
      console.error("Failed to fetch current budget:", err);
    }
  }, [user]);

  useEffect(() => {
    fetchBudgets();
    fetchCurrentBudget();
  }, [fetchBudgets, fetchCurrentBudget]);

  const addBudget = async (data: BudgetFormData) => {
    if (!user) throw new Error("Not authenticated");

    // Check if budget already exists for this month/year
    const existing = await getBudgetByMonth(user.uid, data.year, data.month);
    if (existing) {
      throw new Error("A budget already exists for this month");
    }

    await createBudget(user.uid, data);
    await fetchBudgets();
    await fetchCurrentBudget();
  };

  const editBudget = async (id: string, data: Partial<BudgetFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateBudget(user.uid, id, data);
    await fetchBudgets();
    await fetchCurrentBudget();
  };

  const removeBudget = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteBudget(user.uid, id);
    await fetchBudgets();
    await fetchCurrentBudget();
  };

  const fetchBudgetWithActuals = async (
    year: number,
    month: number
  ): Promise<BudgetWithActuals | null> => {
    if (!user) throw new Error("Not authenticated");
    return await getBudgetWithActuals(user.uid, year, month);
  };

  return {
    budgets,
    currentBudget,
    loading,
    error,
    refetch: fetchBudgets,
    addBudget,
    editBudget,
    removeBudget,
    fetchBudgetWithActuals,
  };
}
