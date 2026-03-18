"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  createRecurringTransaction,
  deleteRecurringTransaction,
  getRecurringTransactions,
  pauseRecurringTransaction,
  resumeRecurringTransaction,
  syncRecurringTransactions,
  updateRecurringTransaction,
} from "@/lib/services/recurringTransactionService";
import {
  RecurringTransaction,
  RecurringTransactionFormData,
  RecurringTransactionUpdateData,
} from "@/lib/types/recurring";

export function useRecurringTransactions(options?: { activeOnly?: boolean }) {
  const { user } = useAuth();
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchRecurringTransactions = useCallback(async () => {
    if (!user) {
      setRecurring([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const data = await getRecurringTransactions(user.uid, {
        activeOnly: options?.activeOnly,
      });
      setRecurring(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user, options?.activeOnly]);

  useEffect(() => {
    void fetchRecurringTransactions();
  }, [fetchRecurringTransactions]);

  const addRecurring = async (data: RecurringTransactionFormData) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    await createRecurringTransaction(user.uid, data);
    await fetchRecurringTransactions();
  };

  const editRecurring = async (
    recurringTransactionId: string,
    data: RecurringTransactionUpdateData
  ) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    await updateRecurringTransaction(user.uid, recurringTransactionId, data);
    await fetchRecurringTransactions();
  };

  const removeRecurring = async (recurringTransactionId: string) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    await deleteRecurringTransaction(user.uid, recurringTransactionId);
    await fetchRecurringTransactions();
  };

  const pauseRecurring = async (recurringTransactionId: string) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    await pauseRecurringTransaction(user.uid, recurringTransactionId);
    await fetchRecurringTransactions();
  };

  const resumeRecurring = async (recurringTransactionId: string) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    await resumeRecurringTransaction(user.uid, recurringTransactionId);
    await fetchRecurringTransactions();
  };

  const syncRecurring = async (asOfDate?: Date) => {
    if (!user) {
      throw new Error("Not authenticated");
    }

    const result = await syncRecurringTransactions(user.uid, asOfDate);
    await fetchRecurringTransactions();
    return result;
  };

  return {
    recurring,
    loading,
    error,
    refetch: fetchRecurringTransactions,
    addRecurring,
    editRecurring,
    deleteRecurring: removeRecurring,
    pauseRecurring,
    resumeRecurring,
    syncRecurring,
  };
}
