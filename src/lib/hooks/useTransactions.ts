"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getRecentTransactions,
  getMonthlyTotals,
} from "@/lib/services/transactionService";
import { Transaction, TransactionFormData, TransactionFilters } from "@/lib/types/transaction";

export function useTransactions(
  filters?: TransactionFilters,
  limitCount?: number | null
) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchTransactions = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getTransactions(user.uid, filters, limitCount);
      setTransactions(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user, filters, limitCount]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const addTransaction = async (
    data: TransactionFormData,
    categoryName?: string,
    categoryColor?: string,
    importSourceName?: string
  ) => {
    if (!user) throw new Error("Not authenticated");
    await createTransaction(user.uid, data, categoryName, categoryColor, importSourceName);
    await fetchTransactions();
  };

  const editTransaction = async (
    id: string,
    data: Partial<TransactionFormData>,
    categoryName?: string,
    categoryColor?: string
  ) => {
    if (!user) throw new Error("Not authenticated");
    await updateTransaction(user.uid, id, data, categoryName, categoryColor);
    await fetchTransactions();
  };

  const removeTransaction = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteTransaction(user.uid, id);
    await fetchTransactions();
  };

  return {
    transactions,
    loading,
    error,
    refetch: fetchTransactions,
    addTransaction,
    editTransaction,
    removeTransaction,
  };
}

export function useRecentTransactions(count: number = 10) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      if (!user) return;

      try {
        const data = await getRecentTransactions(user.uid, count);
        setTransactions(data);
      } catch (err) {
        console.error("Failed to fetch recent transactions:", err);
      } finally {
        setLoading(false);
      }
    }

    fetch();
  }, [user, count]);

  return { transactions, loading };
}

export function useMonthlyTotals(year: number, month: number) {
  const { user } = useAuth();
  const [totals, setTotals] = useState({ income: 0, expenses: 0, net: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      if (!user) return;

      try {
        const data = await getMonthlyTotals(user.uid, year, month);
        setTotals(data);
      } catch (err) {
        console.error("Failed to fetch monthly totals:", err);
      } finally {
        setLoading(false);
      }
    }

    fetch();
  }, [user, year, month]);

  return { totals, loading };
}
