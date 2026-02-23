"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getMonthlyIncome,
  setMonthlyIncome,
} from "@/lib/services/incomeService";
import { MonthlyIncome, MonthlyIncomeFormData } from "@/lib/types/income";
import { format } from "date-fns";

export function useIncome(date?: Date) {
  const { user } = useAuth();
  const now = date || new Date();
  const yearMonth = format(now, "yyyy-MM");

  const [income, setIncome] = useState<MonthlyIncome | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchIncome = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getMonthlyIncome(user.uid, yearMonth);
      setIncome(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user, yearMonth]);

  useEffect(() => {
    fetchIncome();
  }, [fetchIncome]);

  const saveIncome = async (data: MonthlyIncomeFormData) => {
    if (!user) throw new Error("Not authenticated");
    await setMonthlyIncome(user.uid, yearMonth, data);
    await fetchIncome();
  };

  return {
    income,
    loading,
    error,
    saveIncome,
    refetch: fetchIncome,
    yearMonth,
  };
}
