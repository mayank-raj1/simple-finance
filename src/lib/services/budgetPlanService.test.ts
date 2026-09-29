import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BudgetPlan } from "@/lib/types/budget";

const firestoreMocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join("/") })),
  getDoc: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TIMESTAMP"),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
}));

vi.mock("firebase/firestore", () => firestoreMocks);

vi.mock("@/lib/firebase/config", () => ({
  db: () => ({ name: "mock-db" }),
}));

import { getBudgetPlan, saveBudgetPlan, updateBudgetCutGoal } from "./budgetPlanService";

function buildPlan(overrides: Partial<BudgetPlan> = {}): BudgetPlan {
  const sourceWindow = {
    startMonthKey: "2026-03",
    endMonthKey: "2026-05",
    monthKeys: ["2026-03", "2026-04", "2026-05"],
    monthCount: 3,
  };
  const frameworkBucket = {
    actualAmount: 0,
    actualPercent: 0,
    deltaAmount: 0,
    label: "Needs",
    role: "needs" as const,
    targetAmount: 0,
    targetPercent: 0.5,
  };
  const assessment = {
    targetMonthKey: "2026-06",
    sourceWindow,
    verdict: "watch" as const,
    summary: "Test assessment",
    income: 0,
    incomeSource: "missing" as const,
    missingIncome: true,
    averageMonthlySpend: 0,
    adjustedMonthlySpend: 0,
    totalRecommendedBudget: 0,
    monthlyGap: 0,
    potentialMonthlySavings: 0,
    topDrivers: [],
    outliers: [],
    categoryTargets: [],
    warnings: [],
  };

  return {
    id: "2026-06",
    monthKey: "2026-06",
    status: "draft",
    source: "generated",
    sourceWindow,
    assessmentSummary: "Test assessment",
    assessment,
    framework: {
      income: 0,
      incomeSource: "missing",
      buckets: {
        needs: frameworkBucket,
        wants: { ...frameworkBucket, label: "Wants", role: "wants", targetPercent: 0.3 },
        savings: {
          ...frameworkBucket,
          label: "Savings",
          role: "savings",
          targetPercent: 0.2,
        },
      },
      monthlySurplus: 0,
      warnings: [],
    },
    categoryTargets: [],
    cutGoals: [],
    ...overrides,
  };
}

describe("budgetPlanService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads a saved monthly budget plan", async () => {
    firestoreMocks.getDoc.mockResolvedValue({
      exists: () => true,
      id: "2026-06",
      data: () => buildPlan({ id: undefined }),
    });

    await expect(getBudgetPlan("user-1", "2026-06")).resolves.toEqual(
      expect.objectContaining({ id: "2026-06", monthKey: "2026-06" })
    );
    expect(firestoreMocks.doc).toHaveBeenCalledWith(
      { name: "mock-db" },
      "users",
      "user-1",
      "budgetPlans",
      "2026-06"
    );
  });

  it("saves a plan snapshot at users/{userId}/budgetPlans/{yyyy-MM}", async () => {
    firestoreMocks.getDoc.mockResolvedValue({ exists: () => false });

    await saveBudgetPlan("user-1", buildPlan({ status: "accepted" }));

    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { path: "users/user-1/budgetPlans/2026-06" },
      expect.objectContaining({
        monthKey: "2026-06",
        status: "accepted",
        createdAt: "SERVER_TIMESTAMP",
        updatedAt: "SERVER_TIMESTAMP",
      }),
      { merge: true }
    );
  });

  it("updates a saved cut goal status without changing the goal identity", async () => {
    firestoreMocks.getDoc.mockResolvedValue({
      exists: () => true,
      id: "2026-06",
      data: () =>
        buildPlan({
          cutGoals: [
            {
              id: "cut-2026-06-shopping",
              categoryId: "shopping",
              categoryName: "Shopping",
              categoryColor: "#EAB308",
              budgetRole: "want",
              currentAverage: 100_000,
              targetAmount: 75_000,
              monthlySavings: 25_000,
              annualSavings: 300_000,
              difficulty: "medium",
              status: "open",
              rationale: "Flexible spending category.",
            },
          ],
        }),
    });

    await updateBudgetCutGoal("user-1", "2026-06", "cut-2026-06-shopping", {
      status: "done",
    });

    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { path: "users/user-1/budgetPlans/2026-06" },
      expect.objectContaining({
        cutGoals: [
          expect.objectContaining({
            id: "cut-2026-06-shopping",
            categoryId: "shopping",
            status: "done",
          }),
        ],
        updatedAt: "SERVER_TIMESTAMP",
      })
    );
  });
});
