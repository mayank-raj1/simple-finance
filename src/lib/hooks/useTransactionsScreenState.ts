"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/lib/hooks/useCategories";
import { useTransactions } from "@/lib/hooks/useTransactions";
import { getBudgetPlan } from "@/lib/services/budgetPlanService";
import type { BudgetPlan } from "@/lib/types/budget";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import {
  calculateCategorySpending,
  calculateExpenseBudgetLimit,
  calculateTransactionOverviewSegments,
  calculateTransactionSummary,
  filterTransactions,
  getTransactionsTabCount,
  type TransactionCategorySpending,
  type TransactionOverviewSegment,
  type TransactionSummaryData,
} from "@/lib/utils/transactionPageData";

export interface TransactionMonthOption {
  key: string;
  label: string;
  year: number;
  month: number;
}

export interface TransactionsScreenState {
  categories: Category[];
  categoriesLoading: boolean;
  filteredTransactions: Transaction[];
  filterCategories: string[];
  filterType: Transaction["type"] | null;
  loading: boolean;
  monthOptions: TransactionMonthOption[];
  overviewSegments: TransactionOverviewSegment[];
  search: string;
  selectedMonthKey: string;
  spendingCategories: TransactionCategorySpending[];
  summary: TransactionSummaryData;
  transactionCount: number;
  transactions: Transaction[];
  clearFilters: () => void;
  removeTransaction: (id: string) => Promise<void>;
  setFilterType: (type: Transaction["type"] | null) => void;
  setSearch: (value: string) => void;
  setSelectedMonthKey: (key: string) => void;
  toggleCategoryFilter: (categoryId: string) => void;
}

export function useTransactionsScreenState(): TransactionsScreenState {
  const { user } = useAuth();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [filterType, setFilterType] = useState<Transaction["type"] | null>(
    null
  );
  const [budgetPlan, setBudgetPlan] = useState<BudgetPlan | null>(null);

  const monthOptions = useMemo(() => {
    const currentMonth = new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1
    );

    return Array.from({ length: 12 }, (_, index) => {
      const value = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() - index,
        1
      );

      return {
        key: format(value, "yyyy-MM"),
        label: format(value, "MMMM yyyy"),
        year: value.getFullYear(),
        month: value.getMonth() + 1,
      };
    });
  }, []);

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;

  const filters = useMemo(() => {
    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    return {
      startDate,
      endDate,
    };
  }, [selectedMonth, selectedYear]);

  const { transactions, loading, removeTransaction } = useTransactions(
    filters,
    null
  );
  const { categories, loading: categoriesLoading } = useCategories();

  useEffect(() => {
    let active = true;
    const loadPlan = user
      ? getBudgetPlan(user.uid, selectedMonthKey)
      : Promise.resolve(null);

    loadPlan
      .then((plan) => {
        if (active) {
          setBudgetPlan(plan);
        }
      })
      .catch(() => {
        if (active) {
          setBudgetPlan(null);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedMonthKey, user]);

  const expenseBudgetLimit = useMemo(
    () => calculateExpenseBudgetLimit(categories, budgetPlan),
    [budgetPlan, categories]
  );

  const summary = useMemo(
    () => calculateTransactionSummary(transactions, expenseBudgetLimit),
    [expenseBudgetLimit, transactions]
  );

  const spendingCategories = useMemo(
    () => calculateCategorySpending(transactions),
    [transactions]
  );

  const overviewSegments = useMemo(
    () => calculateTransactionOverviewSegments(spendingCategories),
    [spendingCategories]
  );

  const filteredTransactions = useMemo(
    () =>
      filterTransactions(transactions, {
        search,
        type: filterType,
        categoryIds: filterCategories,
      }),
    [filterCategories, filterType, search, transactions]
  );

  const setSelectedMonthKey = (key: string) => {
    const nextMonth = monthOptions.find((option) => option.key === key);

    if (!nextMonth) {
      return;
    }

    setSelectedYear(nextMonth.year);
    setSelectedMonth(nextMonth.month);
  };

  const toggleCategoryFilter = (categoryId: string) => {
    setFilterCategories((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId]
    );
  };

  const clearFilters = () => {
    setFilterType(null);
    setFilterCategories([]);
  };

  return {
    categories,
    categoriesLoading,
    filteredTransactions,
    filterCategories,
    filterType,
    loading,
    monthOptions,
    overviewSegments,
    search,
    selectedMonthKey,
    spendingCategories,
    summary,
    transactionCount: getTransactionsTabCount(transactions),
    transactions,
    clearFilters,
    removeTransaction,
    setFilterType,
    setSearch,
    setSelectedMonthKey,
    toggleCategoryFilter,
  };
}
