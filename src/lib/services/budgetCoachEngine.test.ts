import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import {
  buildBudgetCoachPlan,
  getBudgetSourceWindow,
} from "@/lib/services/budgetCoachEngine";

function fakeTimestamp(date: string): Transaction["date"] {
  return { toDate: () => new Date(`${date}T12:00:00.000Z`) } as Transaction["date"];
}

function buildCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: "shopping",
    name: "Shopping",
    color: "#EAB308",
    icon: "shopping-bag",
    classification: "expense",
    type: "variable",
    budgetRole: "want",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: fakeTimestamp("2026-01-01") as Category["createdAt"],
    updatedAt: fakeTimestamp("2026-01-01") as Category["updatedAt"],
    ...overrides,
  };
}

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: "tx-1",
    type: "expense",
    name: "Store",
    amount: 10_000,
    currency: "USD",
    date: fakeTimestamp("2026-03-05"),
    categoryId: "shopping",
    categoryName: "Shopping",
    categoryColor: "#EAB308",
    tagIds: [],
    excluded: false,
    createdAt: fakeTimestamp("2026-03-05") as Transaction["createdAt"],
    updatedAt: fakeTimestamp("2026-03-05") as Transaction["updatedAt"],
    ...overrides,
  };
}

describe("budgetCoachEngine", () => {
  it("selects the last three full months before the target month", () => {
    expect(getBudgetSourceWindow(new Date("2026-06-19T12:00:00")).monthKeys).toEqual([
      "2026-03",
      "2026-04",
      "2026-05",
    ]);
  });

  it("filters excluded transactions and falls back to income transactions", () => {
    const result = buildBudgetCoachPlan({
      categories: [buildCategory()],
      explicitMonthlyIncome: null,
      targetMonth: new Date("2026-06-01T12:00:00"),
      targetMonthTransactions: [],
      baselineTransactions: [
        buildTransaction({ id: "march", date: fakeTimestamp("2026-03-05"), amount: 10_000 }),
        buildTransaction({
          id: "excluded",
          date: fakeTimestamp("2026-04-05"),
          amount: 99_000,
          excluded: true,
        }),
        buildTransaction({
          id: "income-1",
          type: "income",
          categoryId: "salary",
          categoryName: "Salary",
          amount: 300_000,
          date: fakeTimestamp("2026-03-01"),
        }),
        buildTransaction({
          id: "income-2",
          type: "income",
          categoryId: "salary",
          categoryName: "Salary",
          amount: 300_000,
          date: fakeTimestamp("2026-04-01"),
        }),
        buildTransaction({
          id: "income-3",
          type: "income",
          categoryId: "salary",
          categoryName: "Salary",
          amount: 300_000,
          date: fakeTimestamp("2026-05-01"),
        }),
      ],
    });

    expect(result.assessment.incomeSource).toBe("transactions");
    expect(result.assessment.income).toBe(300_000);
    expect(result.categoryTargets[0].baselineAverage).toBe(3_333);
  });

  it("downweights unusually large non-recurring category spikes", () => {
    const result = buildBudgetCoachPlan({
      categories: [buildCategory()],
      explicitMonthlyIncome: 500_000,
      targetMonth: new Date("2026-06-01T12:00:00"),
      targetMonthTransactions: [],
      baselineTransactions: [
        buildTransaction({ id: "march", date: fakeTimestamp("2026-03-05"), amount: 10_000 }),
        buildTransaction({ id: "april", date: fakeTimestamp("2026-04-05"), amount: 10_000 }),
        buildTransaction({
          id: "may",
          date: fakeTimestamp("2026-05-05"),
          amount: 100_000,
          cleanedMerchant: "One Big Store",
        }),
      ],
    });

    const target = result.categoryTargets[0];

    expect(target.baselineAverage).toBe(40_000);
    expect(target.adjustedAverage).toBe(10_000);
    expect(target.outlierAdjusted).toBe(true);
    expect(result.assessment.outliers).toEqual([
      expect.objectContaining({
        amount: 100_000,
        categoryName: "Shopping",
        monthKey: "2026-05",
        replacementAmount: 10_000,
      }),
    ]);
  });

  it("does not downweight spikes that are mostly recurring", () => {
    const result = buildBudgetCoachPlan({
      categories: [buildCategory()],
      explicitMonthlyIncome: 500_000,
      targetMonth: new Date("2026-06-01T12:00:00"),
      targetMonthTransactions: [],
      baselineTransactions: [
        buildTransaction({ id: "march", date: fakeTimestamp("2026-03-05"), amount: 10_000 }),
        buildTransaction({ id: "april", date: fakeTimestamp("2026-04-05"), amount: 10_000 }),
        buildTransaction({
          id: "may",
          date: fakeTimestamp("2026-05-05"),
          amount: 100_000,
          recurringTransactionId: "recurring-shopping",
        }),
      ],
    });

    expect(result.categoryTargets[0].outlierAdjusted).toBe(false);
    expect(result.assessment.outliers).toEqual([]);
  });

  it("generates ranked cut goals and 50/30/20 diagnostics", () => {
    const result = buildBudgetCoachPlan({
      categories: [
        buildCategory({
          id: "rent",
          name: "Rent",
          budgetRole: "need",
          type: "fixed",
          budgetAmount: 500_000,
        }),
        buildCategory({
          id: "shopping",
          name: "Shopping",
          budgetRole: "want",
          budgetAmount: 0,
        }),
        buildCategory({
          id: "savings",
          name: "Savings Transfer",
          budgetRole: "saving",
          type: "financial",
          budgetAmount: 0,
        }),
      ],
      explicitMonthlyIncome: 1_000_000,
      targetMonth: new Date("2026-06-01T12:00:00"),
      targetMonthTransactions: [],
      baselineTransactions: [
        ...["2026-03-05", "2026-04-05", "2026-05-05"].map((date, index) =>
          buildTransaction({
            id: `rent-${index}`,
            categoryId: "rent",
            categoryName: "Rent",
            amount: 500_000,
            date: fakeTimestamp(date),
          })
        ),
        ...["2026-03-07", "2026-04-07", "2026-05-07"].map((date, index) =>
          buildTransaction({
            id: `shopping-${index}`,
            categoryId: "shopping",
            categoryName: "Shopping",
            amount: 300_000,
            date: fakeTimestamp(date),
          })
        ),
        ...["2026-03-09", "2026-04-09", "2026-05-09"].map((date, index) =>
          buildTransaction({
            id: `savings-${index}`,
            categoryId: "savings",
            categoryName: "Savings Transfer",
            amount: 200_000,
            date: fakeTimestamp(date),
          })
        ),
      ],
    });

    expect(result.cutGoals[0]).toEqual(
      expect.objectContaining({
        categoryId: "shopping",
        monthlySavings: 54_000,
      })
    );
    expect(result.framework.buckets.needs.actualPercent).toBe(50);
    expect(result.framework.buckets.wants.actualPercent).toBe(30);
    expect(result.framework.buckets.savings.actualPercent).toBe(20);
  });
});
