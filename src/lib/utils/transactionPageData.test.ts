import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import {
  buildTransactionRowDetailData,
  buildTransactionSearchText,
  calculateCategorySpending,
  calculateTransactionOverviewSegments,
  calculateExpenseBudgetLimit,
  calculateTransactionSummary,
  filterTransactions,
  getTransactionDisplayName,
  getTransactionsTabCount,
  groupTransactionsByDate,
} from "@/lib/utils/transactionPageData";

function buildTransaction(
  overrides: Partial<Transaction> = {}
): Transaction {
  return {
    id: "tx-1",
    type: "expense",
    name: "Coffee Shop",
    amount: 650,
    currency: "USD",
    date: { toDate: () => new Date("2026-03-14T12:00:00.000Z") } as Transaction["date"],
    tagIds: [],
    excluded: false,
    createdAt: { toDate: () => new Date("2026-03-14T12:00:00.000Z") } as Transaction["createdAt"],
    updatedAt: { toDate: () => new Date("2026-03-14T12:00:00.000Z") } as Transaction["updatedAt"],
    ...overrides,
  };
}

function buildCategory(
  overrides: Partial<Category> = {}
): Category {
  return {
    id: "cat-1",
    name: "Housing",
    color: "#123456",
    icon: "home",
    classification: "expense",
    type: "fixed",
    budgetAmount: 120000,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: { toDate: () => new Date("2026-03-14T12:00:00.000Z") } as Category["createdAt"],
    updatedAt: { toDate: () => new Date("2026-03-14T12:00:00.000Z") } as Category["updatedAt"],
    ...overrides,
  };
}

describe("transactionPageData", () => {
  it("prefers the cleaned merchant for display and search", () => {
    const transaction = buildTransaction({
      name: "POS 8492",
      cleanedMerchant: "Blue Bottle Coffee",
      categoryName: "Dining",
      importSourceName: "Amex",
    });

    expect(getTransactionDisplayName(transaction)).toBe("Blue Bottle Coffee");
    expect(buildTransactionSearchText(transaction)).toContain("blue bottle coffee");
    expect(buildTransactionSearchText(transaction)).toContain("dining");
    expect(buildTransactionSearchText(transaction)).toContain("amex");
  });

  it("filters by search text, type, and one category", () => {
    const transactions = [
      buildTransaction({
        id: "tx-1",
        type: "expense",
        categoryId: "coffee",
        categoryName: "Coffee",
        cleanedMerchant: "Blue Bottle",
      }),
      buildTransaction({
        id: "tx-2",
        type: "income",
        name: "Payroll",
        cleanedMerchant: "Payroll",
        categoryId: "salary",
        categoryName: "Salary",
      }),
    ];

    const filtered = filterTransactions(transactions, {
      search: "blue",
      type: "expense",
      categoryIds: ["coffee"],
    });

    expect(filtered.map((transaction) => transaction.id)).toEqual(["tx-1"]);
  });

  it("filters by multiple categories", () => {
    const transactions = [
      buildTransaction({ id: "tx-1", categoryId: "groceries" }),
      buildTransaction({ id: "tx-2", categoryId: "rent" }),
      buildTransaction({ id: "tx-3", categoryId: "travel" }),
    ];

    const filtered = filterTransactions(transactions, {
      search: "",
      type: null,
      categoryIds: ["groceries", "travel"],
    });

    expect(filtered.map((transaction) => transaction.id)).toEqual(["tx-1", "tx-3"]);
  });

  it("calculates summary states using excluded-aware totals and budget", () => {
    const transactions = [
      buildTransaction({ id: "tx-1", type: "income", amount: 350000 }),
      buildTransaction({ id: "tx-2", amount: 120000 }),
      buildTransaction({ id: "tx-3", amount: 90000, excluded: true }),
    ];

    const summary = calculateTransactionSummary(transactions, 100000);

    expect(summary).toEqual({
      income: 350000,
      expenses: 120000,
      netSavings: 230000,
      expenseBudgetLimit: 100000,
      expenseOverBudget: true,
      savingsNegative: false,
    });
  });

  it("keeps expense summary neutral when no budget is configured and flags negative savings", () => {
    const transactions = [
      buildTransaction({ id: "tx-1", type: "income", amount: 50000 }),
      buildTransaction({ id: "tx-2", amount: 90000 }),
    ];

    const summary = calculateTransactionSummary(transactions, 0);

    expect(summary.expenseOverBudget).toBe(false);
    expect(summary.savingsNegative).toBe(true);
    expect(summary.netSavings).toBe(-40000);
  });

  it("derives the expense budget limit from active expense categories only", () => {
    const categories = [
      buildCategory({ id: "cat-1", budgetAmount: 120000 }),
      buildCategory({
        id: "cat-2",
        classification: "income",
        type: "income",
        budgetAmount: 900000,
      }),
      buildCategory({ id: "cat-3", isActive: false, budgetAmount: 50000 }),
      buildCategory({ id: "cat-4", budgetAmount: 30000 }),
    ];

    expect(calculateExpenseBudgetLimit(categories)).toBe(150000);
  });

  it("prefers saved budget plan targets for the expense budget limit", () => {
    const categories = [
      buildCategory({ id: "cat-1", budgetAmount: 120000 }),
      buildCategory({ id: "cat-2", budgetAmount: 30000 }),
    ];

    expect(
      calculateExpenseBudgetLimit(categories, {
        categoryTargets: [
          {
            categoryId: "cat-1",
            categoryName: "Housing",
            categoryColor: "#123456",
            categoryType: "fixed",
            budgetRole: "need",
            existingDefaultAmount: 120000,
            baselineAverage: 110000,
            adjustedAverage: 110000,
            currentMonthActual: 0,
            recommendedAmount: 100000,
            monthlyChange: -10000,
            outlierAdjusted: false,
            confidence: "high",
            rationale: "Saved plan target",
          },
          {
            categoryId: "cat-2",
            categoryName: "Food",
            categoryColor: "#654321",
            categoryType: "variable",
            budgetRole: "want",
            existingDefaultAmount: 30000,
            baselineAverage: 50000,
            adjustedAverage: 50000,
            currentMonthActual: 0,
            recommendedAmount: 45000,
            monthlyChange: -5000,
            outlierAdjusted: false,
            confidence: "high",
            rationale: "Saved plan target",
          },
        ],
      })
    ).toBe(145000);
  });

  it("aggregates expense category spending for the stacked bar", () => {
    const transactions = [
      buildTransaction({
        id: "tx-1",
        categoryId: "groceries",
        categoryName: "Groceries",
        categoryColor: "#00ff00",
        amount: 3000,
      }),
      buildTransaction({
        id: "tx-2",
        categoryId: "groceries",
        categoryName: "Groceries",
        categoryColor: "#00ff00",
        amount: 2000,
      }),
      buildTransaction({
        id: "tx-3",
        categoryId: "rent",
        categoryName: "Rent",
        categoryColor: "#ff0000",
        amount: 8000,
      }),
      buildTransaction({
        id: "tx-4",
        type: "income",
        categoryId: "salary",
        categoryName: "Salary",
        amount: 200000,
      }),
    ];

    expect(calculateCategorySpending(transactions)).toEqual([
      {
        categoryId: "rent",
        categoryName: "Rent",
        categoryColor: "#ff0000",
        total: 8000,
      },
      {
        categoryId: "groceries",
        categoryName: "Groceries",
        categoryColor: "#00ff00",
        total: 5000,
      },
    ]);
  });

  it("builds grouped date labels in descending order", () => {
    const transactions = [
      buildTransaction({
        id: "tx-1",
        date: {
          toDate: () => new Date("2020-03-12T12:00:00.000Z"),
        } as Transaction["date"],
      }),
      buildTransaction({
        id: "tx-2",
        date: {
          toDate: () => new Date("2020-03-14T12:00:00.000Z"),
        } as Transaction["date"],
      }),
      buildTransaction({
        id: "tx-3",
        date: {
          toDate: () => new Date("2020-03-14T09:00:00.000Z"),
        } as Transaction["date"],
      }),
    ];

    expect(groupTransactionsByDate(transactions)).toEqual([
      {
        dateKey: "2020-03-14",
        label: "SATURDAY, MARCH 14, 2020",
        transactions: [transactions[1], transactions[2]],
      },
      {
        dateKey: "2020-03-12",
        label: "THURSDAY, MARCH 12, 2020",
        transactions: [transactions[0]],
      },
    ]);
  });

  it("derives overview segments with an other bucket and a stable total", () => {
    const categories = [
      { categoryId: "1", categoryName: "Rent", categoryColor: "#111111", total: 5000 },
      { categoryId: "2", categoryName: "Food", categoryColor: "#222222", total: 3000 },
      { categoryId: "3", categoryName: "Travel", categoryColor: "#333333", total: 1000 },
      { categoryId: "4", categoryName: "Shopping", categoryColor: "#444444", total: 500 },
      { categoryId: "5", categoryName: "Utilities", categoryColor: "#555555", total: 250 },
      { categoryId: "6", categoryName: "Fees", categoryColor: "#666666", total: 250 },
    ];

    const segments = calculateTransactionOverviewSegments(categories, 5);

    expect(segments).toEqual([
      { name: "Rent", color: "#111111", amount: 5000, percent: 49 },
      { name: "Food", color: "#222222", amount: 3000, percent: 30 },
      { name: "Travel", color: "#333333", amount: 1000, percent: 10 },
      { name: "Shopping", color: "#444444", amount: 500, percent: 5 },
      { name: "Utilities", color: "#555555", amount: 250, percent: 3 },
      { name: "Other", color: "#5C5C5C", amount: 250, percent: 3 },
    ]);
    expect(segments.reduce((sum, segment) => sum + segment.percent, 0)).toBe(
      100
    );
  });

  it("builds row detail data from connected transaction metadata", () => {
    const detail = buildTransactionRowDetailData(
      buildTransaction({
        categoryName: "Groceries",
        categoryColor: "#00ff00",
        importSourceName: "Main Card",
        notes: "Weekly run",
        recurringTransactionId: "schedule-1",
      })
    );

    expect(detail).toEqual({
      items: [
        {
          label: "Category",
          value: "Groceries",
          accentColor: "#00ff00",
        },
        {
          label: "Date",
          value: "Mar 14, 2026",
        },
        {
          label: "Type",
          value: "Expense",
          tone: "negative",
        },
        {
          label: "Source",
          value: "Main Card",
        },
        {
          label: "Recurring",
          value: "Linked schedule",
        },
      ],
      note: "Weekly run",
    });
  });

  it("uses the scoped transaction collection size for tab badges", () => {
    const transactions = [buildTransaction({ id: "tx-1" }), buildTransaction({ id: "tx-2" })];

    expect(getTransactionsTabCount(transactions)).toBe(2);
  });
});
