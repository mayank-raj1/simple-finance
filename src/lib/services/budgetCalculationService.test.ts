import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import { calculateBudgetForMonth } from "@/lib/services/budgetCalculationService";

function fakeTimestamp(date: string): Transaction["date"] {
  return { toDate: () => new Date(`${date}T12:00:00.000Z`) } as Transaction["date"];
}

function buildCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: "groceries",
    name: "Groceries",
    color: "#F97316",
    icon: "shopping-cart",
    classification: "expense",
    type: "variable",
    budgetRole: "need",
    budgetAmount: 80_000,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: fakeTimestamp("2026-06-01") as Category["createdAt"],
    updatedAt: fakeTimestamp("2026-06-01") as Category["updatedAt"],
    ...overrides,
  };
}

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: "tx-1",
    type: "expense",
    name: "Market",
    amount: 90_000,
    currency: "USD",
    date: fakeTimestamp("2026-06-10"),
    categoryId: "groceries",
    categoryName: "Groceries",
    categoryColor: "#F97316",
    tagIds: [],
    excluded: false,
    createdAt: fakeTimestamp("2026-06-10") as Transaction["createdAt"],
    updatedAt: fakeTimestamp("2026-06-10") as Transaction["updatedAt"],
    ...overrides,
  };
}

describe("calculateBudgetForMonth", () => {
  it("prefers saved budget plan targets over category defaults", () => {
    const result = calculateBudgetForMonth(
      new Date("2026-06-01T12:00:00"),
      [buildCategory()],
      [buildTransaction()],
      300_000,
      {
        categoryTargets: [
          {
            categoryId: "groceries",
            categoryName: "Groceries",
            categoryColor: "#F97316",
            categoryType: "variable",
            budgetRole: "need",
            existingDefaultAmount: 80_000,
            baselineAverage: 100_000,
            adjustedAverage: 100_000,
            currentMonthActual: 90_000,
            recommendedAmount: 120_000,
            monthlyChange: 20_000,
            outlierAdjusted: false,
            confidence: "high",
            rationale: "Test plan target",
          },
        ],
      }
    );

    expect(result.categories.variable[0].budgeted).toBe(120_000);
    expect(result.categories.variable[0].isOverBudget).toBe(false);
    expect(result.totalBudgeted).toBe(120_000);
  });

  it("falls back to category defaults when a plan target is absent", () => {
    const result = calculateBudgetForMonth(
      new Date("2026-06-01T12:00:00"),
      [buildCategory()],
      [buildTransaction()],
      300_000,
      null
    );

    expect(result.categories.variable[0].budgeted).toBe(80_000);
    expect(result.categories.variable[0].isOverBudget).toBe(true);
  });
});
