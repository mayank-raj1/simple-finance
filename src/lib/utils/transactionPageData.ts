import { format, isToday, isYesterday } from "date-fns";
import type { BudgetPlan } from "@/lib/types/budget";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";

export interface TransactionPageFilters {
  search: string;
  type: Transaction["type"] | null;
  categoryIds: string[];
}

export interface TransactionCategorySpending {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  total: number;
}

export interface TransactionOverviewSegment {
  name: string;
  color: string;
  amount: number;
  percent: number;
}

export interface TransactionDateGroup {
  dateKey: string;
  label: string;
  transactions: Transaction[];
}

export interface TransactionRowDetailItem {
  label: string;
  value: string;
  accentColor?: string;
  tone?: "default" | "positive" | "negative";
}

export interface TransactionRowDetailData {
  items: TransactionRowDetailItem[];
  note?: string;
}

export interface TransactionSummaryData {
  income: number;
  expenses: number;
  netSavings: number;
  expenseBudgetLimit: number;
  expenseOverBudget: boolean;
  savingsNegative: boolean;
}

export function getTransactionDisplayName(
  transaction: Pick<Transaction, "cleanedMerchant" | "name">
): string {
  return transaction.cleanedMerchant?.trim() || transaction.name;
}

function resolveTransactionDate(
  value: Date | Pick<Transaction, "date">["date"]
): Date {
  return value instanceof Date ? value : value.toDate();
}

export function formatTransactionTableDate(
  value: Date | Pick<Transaction, "date">["date"]
): string {
  return format(resolveTransactionDate(value), "MMM d");
}

export function formatTransactionDateGroupLabel(
  value: Date | Pick<Transaction, "date">["date"]
): string {
  const date = resolveTransactionDate(value);

  if (isToday(date)) {
    return "TODAY";
  }

  if (isYesterday(date)) {
    return "YESTERDAY";
  }

  return format(date, "EEEE, MMMM d, yyyy").toUpperCase();
}

export function buildTransactionSearchText(
  transaction: Pick<
    Transaction,
    "cleanedMerchant" | "name" | "categoryName" | "importSourceName"
  >
): string {
  return [
    getTransactionDisplayName(transaction),
    transaction.categoryName || "",
    transaction.importSourceName || "",
  ]
    .join(" ")
    .toLowerCase();
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionPageFilters
): Transaction[] {
  const normalizedSearch = filters.search.trim().toLowerCase();

  return transactions.filter((transaction) => {
    if (filters.type && transaction.type !== filters.type) {
      return false;
    }

    if (
      filters.categoryIds.length > 0 &&
      (!transaction.categoryId || !filters.categoryIds.includes(transaction.categoryId))
    ) {
      return false;
    }

    if (
      normalizedSearch &&
      !buildTransactionSearchText(transaction).includes(normalizedSearch)
    ) {
      return false;
    }

    return true;
  });
}

export function calculateExpenseBudgetLimit(
  categories: Category[],
  budgetPlan?: Pick<BudgetPlan, "categoryTargets"> | null
): number {
  const planTargets = budgetPlan
    ? new Map(
        budgetPlan.categoryTargets.map((target) => [
          target.categoryId,
          target.recommendedAmount,
        ])
      )
    : undefined;

  return categories.reduce((sum, category) => {
    if (!category.isActive || category.classification !== "expense") {
      return sum;
    }

    return sum + Math.max(0, planTargets?.get(category.id) ?? category.budgetAmount ?? 0);
  }, 0);
}

export function calculateTransactionSummary(
  transactions: Transaction[],
  expenseBudgetLimit: number
): TransactionSummaryData {
  const totals = transactions.reduce(
    (summary, transaction) => {
      if (transaction.excluded) {
        return summary;
      }

      if (transaction.type === "income") {
        summary.income += transaction.amount;
      } else {
        summary.expenses += transaction.amount;
      }

      return summary;
    },
    { income: 0, expenses: 0 }
  );

  const netSavings = totals.income - totals.expenses;

  return {
    income: totals.income,
    expenses: totals.expenses,
    netSavings,
    expenseBudgetLimit,
    expenseOverBudget: expenseBudgetLimit > 0 && totals.expenses > expenseBudgetLimit,
    savingsNegative: netSavings < 0,
  };
}

export function calculateCategorySpending(
  transactions: Transaction[]
): TransactionCategorySpending[] {
  const categoryMap = new Map<string, TransactionCategorySpending>();

  for (const transaction of transactions) {
    if (transaction.excluded || transaction.type !== "expense") {
      continue;
    }

    const categoryId = transaction.categoryId || "uncategorized";
    const existing = categoryMap.get(categoryId);

    if (existing) {
      existing.total += transaction.amount;
      continue;
    }

    categoryMap.set(categoryId, {
      categoryId,
      categoryName: transaction.categoryName || "Uncategorized",
      categoryColor: transaction.categoryColor || "#94A3B8",
      total: transaction.amount,
    });
  }

  return Array.from(categoryMap.values()).sort((left, right) => right.total - left.total);
}

export function calculateTransactionOverviewSegments(
  categories: TransactionCategorySpending[],
  maxSegments: number = 5
): TransactionOverviewSegment[] {
  const totalSpending = categories.reduce(
    (sum, category) => sum + category.total,
    0
  );

  if (totalSpending === 0) {
    return [];
  }

  const topCategories = categories.slice(0, maxSegments);
  const otherCategories = categories.slice(maxSegments);
  const otherTotal = otherCategories.reduce(
    (sum, category) => sum + category.total,
    0
  );

  const segments: TransactionOverviewSegment[] = [
    ...topCategories.map((category) => ({
      name: category.categoryName,
      color: category.categoryColor,
      amount: category.total,
      percent: Math.round((category.total / totalSpending) * 100),
    })),
  ];

  if (otherTotal > 0) {
    segments.push({
      name: "Other",
      color: "#5C5C5C",
      amount: otherTotal,
      percent: Math.round((otherTotal / totalSpending) * 100),
    });
  }

  const percentDifference =
    100 - segments.reduce((sum, segment) => sum + segment.percent, 0);

  if (percentDifference !== 0 && segments.length > 0) {
    segments[0].percent += percentDifference;
  }

  return segments;
}

export function groupTransactionsByDate(
  transactions: Transaction[]
): TransactionDateGroup[] {
  const groups = new Map<string, Transaction[]>();

  for (const transaction of transactions) {
    const date = resolveTransactionDate(transaction.date);
    const dateKey = format(date, "yyyy-MM-dd");
    const existingGroup = groups.get(dateKey);

    if (existingGroup) {
      existingGroup.push(transaction);
      continue;
    }

    groups.set(dateKey, [transaction]);
  }

  return Array.from(groups.entries())
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([dateKey, groupedTransactions]) => ({
      dateKey,
      label: formatTransactionDateGroupLabel(new Date(`${dateKey}T12:00:00`)),
      transactions: groupedTransactions,
    }));
}

export function buildTransactionRowDetailData(
  transaction: Transaction
): TransactionRowDetailData {
  const items: TransactionRowDetailItem[] = [
    {
      label: "Category",
      value: transaction.categoryName || "Uncategorized",
      accentColor: transaction.categoryColor || "#94A3B8",
    },
    {
      label: "Date",
      value: format(resolveTransactionDate(transaction.date), "MMM d, yyyy"),
    },
    {
      label: "Type",
      value: transaction.type === "income" ? "Income" : "Expense",
      tone: transaction.type === "income" ? "positive" : "negative",
    },
  ];

  if (transaction.importSourceName) {
    items.push({
      label: "Source",
      value: transaction.importSourceName,
    });
  }

  if (transaction.recurringTransactionId) {
    items.push({
      label: "Recurring",
      value: "Linked schedule",
    });
  }

  const note = transaction.notes?.trim();

  return {
    items,
    note: note ? note : undefined,
  };
}

export function getTransactionsTabCount(transactions: Transaction[]): number {
  return transactions.length;
}
