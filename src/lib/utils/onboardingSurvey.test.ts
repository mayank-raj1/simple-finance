import { describe, expect, it } from "vitest";
import {
  createDefaultOnboardingSurvey,
  getTotalFixedExpensesCents,
  getTotalMonthlyIncomeCents,
  reorderGoals,
  validateOnboardingStep,
} from "@/lib/utils/onboardingSurvey";
import type { OnboardingGoal } from "@/lib/types/onboarding";

describe("onboardingSurvey utilities", () => {
  it("creates a versioned default survey for the provided currency", () => {
    const survey = createDefaultOnboardingSurvey("CAD");

    expect(survey.version).toBe(1);
    expect(survey.currency).toBe("CAD");
    expect(survey.currentStep).toBe(0);
    expect(validateOnboardingStep(survey, 0).errors).toContain("Enter an age of at least 13.");
  });

  it("totals monthly income and fixed expenses in cents", () => {
    const survey = createDefaultOnboardingSurvey("USD");
    survey.income.monthlyTakeHomeCents = 500000;
    survey.income.additionalSources = [
      { id: "side-1", label: "Tutoring", monthlyAmountCents: 35000 },
      { id: "side-2", label: "Dividends", monthlyAmountCents: 1250 },
    ];
    survey.fixedExpenses = {
      insuranceCents: 25000,
      loanPaymentsCents: 42500,
      rentMortgageCents: 190000,
      subscriptionsCents: 3000,
      utilitiesCents: 18000,
    };

    expect(getTotalMonthlyIncomeCents(survey)).toBe(536250);
    expect(getTotalFixedExpensesCents(survey)).toBe(278500);
  });

  it("allows zero income while returning a warning", () => {
    const survey = createDefaultOnboardingSurvey("USD");
    survey.income.monthlyTakeHomeCents = 0;

    const validation = validateOnboardingStep(survey, 1);

    expect(validation.errors).toEqual([]);
    expect(validation.warnings).toContain(
      "Zero income is allowed. The generated plan should focus on stability first."
    );
  });

  it("allows open-ended goals but rejects target dates in the past", () => {
    const survey = createDefaultOnboardingSurvey("USD");
    survey.goals = [
      {
        id: "goal-1",
        label: "Emergency Fund",
        priority: 1,
        targetAmountCents: null,
        targetDate: null,
        type: "emergency-fund",
      },
      {
        id: "goal-2",
        label: "Vacation",
        priority: 2,
        targetAmountCents: null,
        targetDate: "2024-01-01",
        type: "vacation",
      },
    ];

    const validation = validateOnboardingStep(survey, 4, new Date("2026-06-20T12:00:00"));

    expect(validation.errors).toEqual(["Vacation has a target date in the past."]);
  });

  it("reorders goals and rewrites priorities", () => {
    const goals: OnboardingGoal[] = [
      {
        id: "first",
        label: "Emergency Fund",
        priority: 1,
        targetAmountCents: null,
        targetDate: null,
        type: "emergency-fund",
      },
      {
        id: "second",
        label: "Vacation",
        priority: 2,
        targetAmountCents: null,
        targetDate: null,
        type: "vacation",
      },
      {
        id: "third",
        label: "Investments",
        priority: 3,
        targetAmountCents: null,
        targetDate: null,
        type: "investments",
      },
    ];

    expect(reorderGoals(goals, "third", "first")).toMatchObject([
      { id: "third", priority: 1 },
      { id: "first", priority: 2 },
      { id: "second", priority: 3 },
    ]);
  });
});
