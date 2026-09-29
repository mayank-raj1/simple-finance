import {
  ONBOARDING_SURVEY_VERSION,
  type DebtEntry,
  type DebtType,
  type GoalType,
  type OnboardingGoal,
  type OnboardingStepIndex,
  type OnboardingStepValidation,
  type OnboardingSurveyData,
  type SpendingPreference,
} from "@/lib/types/onboarding";

export const DEFAULT_SPENDING_PREFERENCE_RANK: SpendingPreference[] = [
  "balanced",
  "save-aggressively",
  "pay-off-debt",
  "grow-investments",
  "live-comfortably",
];

export const DEBT_TYPES: Array<{
  value: DebtType;
  label: string;
}> = [
  { value: "credit-card", label: "Credit card" },
  { value: "student-loan", label: "Student loan" },
  { value: "car-loan", label: "Car loan" },
  { value: "mortgage", label: "Mortgage" },
];

export const GOAL_OPTIONS: Array<{
  type: GoalType;
  label: string;
  description: string;
}> = [
  {
    type: "emergency-fund",
    label: "Emergency Fund",
    description: "Build a cash buffer for surprises.",
  },
  {
    type: "pay-off-debt",
    label: "Pay Off Debt",
    description: "Target balances and interest.",
  },
  {
    type: "home-down-payment",
    label: "Home Down Payment",
    description: "Save toward a future property.",
  },
  { type: "car", label: "Car", description: "Plan for a vehicle purchase." },
  { type: "vacation", label: "Vacation", description: "Fund a future trip." },
  { type: "education", label: "Education", description: "Prepare for school costs." },
  { type: "wedding", label: "Wedding", description: "Budget for a big event." },
  {
    type: "investments",
    label: "Investments",
    description: "Grow long-term wealth.",
  },
  {
    type: "early-retirement",
    label: "Early Retirement",
    description: "Pull forward financial freedom.",
  },
  { type: "business", label: "Business", description: "Start or fund a venture." },
  { type: "custom", label: "Custom", description: "Add your own goal." },
];

export const SPENDING_PREFERENCE_LABELS: Record<SpendingPreference, string> = {
  balanced: "Balanced",
  "grow-investments": "Grow investments",
  "live-comfortably": "Live comfortably",
  "pay-off-debt": "Pay off debt",
  "save-aggressively": "Save aggressively",
};

const MAX_ONBOARDING_STEP_INDEX = 6;

function sanitizeStep(value: unknown): OnboardingStepIndex {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(MAX_ONBOARDING_STEP_INDEX, Math.max(0, Math.round(value))) as OnboardingStepIndex;
}

function sanitizeCents(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.round(value));
}

function sanitizeAge(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

function sortGoalsByPriority(goals: OnboardingGoal[]): OnboardingGoal[] {
  return goals
    .slice()
    .sort((left, right) => left.priority - right.priority)
    .map((goal, index) => ({ ...goal, priority: index + 1 }));
}

function assignGoalPriorities(goals: readonly OnboardingGoal[]): OnboardingGoal[] {
  return goals.map((goal, index) => ({ ...goal, priority: index + 1 }));
}

export function createDefaultOnboardingSurvey(currency = "USD"): OnboardingSurveyData {
  return {
    version: ONBOARDING_SURVEY_VERSION,
    currentStep: 0,
    currency,
    aboutYou: {
      age: null,
      location: "",
      employmentStatus: "",
      householdSize: "",
    },
    income: {
      monthlyTakeHomeCents: null,
      consistency: "consistent",
      additionalSources: [],
    },
    fixedExpenses: {
      rentMortgageCents: null,
      utilitiesCents: null,
      insuranceCents: null,
      loanPaymentsCents: null,
      subscriptionsCents: null,
    },
    situation: {
      savingsRange: "",
      debts: [],
      currentlyInvests: null,
      monthlyInvestmentCents: null,
      emergencyFundStatus: "",
    },
    goals: [],
    preferences: {
      spendingPreferenceRank: DEFAULT_SPENDING_PREFERENCE_RANK,
      untouchableCategories: [],
      riskTolerance: "",
      handsOnLevel: "",
    },
    generationStatus: "idle",
  };
}

export function normalizeOnboardingSurvey(
  raw: Partial<OnboardingSurveyData> | null | undefined,
  fallbackCurrency = "USD"
): OnboardingSurveyData {
  const defaults = createDefaultOnboardingSurvey(raw?.currency || fallbackCurrency);

  if (!raw) {
    return defaults;
  }

  const normalizedDebts = Array.isArray(raw.situation?.debts)
    ? raw.situation.debts
        .filter((debt): debt is DebtEntry => Boolean(debt?.type))
        .map((debt) => ({
          type: debt.type,
          amountCents: sanitizeCents(debt.amountCents),
        }))
    : defaults.situation.debts;

  const normalizedGoals = Array.isArray(raw.goals)
    ? sortGoalsByPriority(
        raw.goals
          .filter((goal): goal is OnboardingGoal => Boolean(goal?.id && goal?.type))
          .map((goal, index) => ({
            ...goal,
            label: goal.label || "Goal",
            targetAmountCents: sanitizeCents(goal.targetAmountCents),
            targetDate: goal.targetDate || null,
            priority: typeof goal.priority === "number" ? goal.priority : index + 1,
          }))
      )
    : defaults.goals;

  return {
    ...defaults,
    ...raw,
    version: ONBOARDING_SURVEY_VERSION,
    currentStep: sanitizeStep(raw.currentStep),
    currency: raw.currency || fallbackCurrency,
    aboutYou: {
      ...defaults.aboutYou,
      ...raw.aboutYou,
      age: sanitizeAge(raw.aboutYou?.age),
    },
    income: {
      ...defaults.income,
      ...raw.income,
      monthlyTakeHomeCents: sanitizeCents(raw.income?.monthlyTakeHomeCents),
      additionalSources: Array.isArray(raw.income?.additionalSources)
        ? raw.income.additionalSources.map((source) => ({
            id: source.id,
            label: source.label,
            monthlyAmountCents: sanitizeCents(source.monthlyAmountCents),
          }))
        : defaults.income.additionalSources,
    },
    fixedExpenses: {
      ...defaults.fixedExpenses,
      ...raw.fixedExpenses,
      rentMortgageCents: sanitizeCents(raw.fixedExpenses?.rentMortgageCents),
      utilitiesCents: sanitizeCents(raw.fixedExpenses?.utilitiesCents),
      insuranceCents: sanitizeCents(raw.fixedExpenses?.insuranceCents),
      loanPaymentsCents: sanitizeCents(raw.fixedExpenses?.loanPaymentsCents),
      subscriptionsCents: sanitizeCents(raw.fixedExpenses?.subscriptionsCents),
    },
    situation: {
      ...defaults.situation,
      ...raw.situation,
      debts: normalizedDebts,
      monthlyInvestmentCents: sanitizeCents(raw.situation?.monthlyInvestmentCents),
    },
    goals: normalizedGoals,
    preferences: {
      ...defaults.preferences,
      ...raw.preferences,
      spendingPreferenceRank:
        raw.preferences?.spendingPreferenceRank?.length === DEFAULT_SPENDING_PREFERENCE_RANK.length
          ? raw.preferences.spendingPreferenceRank
          : defaults.preferences.spendingPreferenceRank,
      untouchableCategories: Array.isArray(raw.preferences?.untouchableCategories)
        ? raw.preferences.untouchableCategories
        : defaults.preferences.untouchableCategories,
    },
  };
}

export function getTotalMonthlyIncomeCents(survey: OnboardingSurveyData): number {
  const primary = survey.income.monthlyTakeHomeCents ?? 0;
  const additional = survey.income.additionalSources.reduce(
    (total, source) => total + (source.monthlyAmountCents ?? 0),
    0
  );

  return primary + additional;
}

export function getTotalFixedExpensesCents(survey: OnboardingSurveyData): number {
  const expenses = survey.fixedExpenses;

  return (
    (expenses.rentMortgageCents ?? 0) +
    (expenses.utilitiesCents ?? 0) +
    (expenses.insuranceCents ?? 0) +
    (expenses.loanPaymentsCents ?? 0) +
    (expenses.subscriptionsCents ?? 0)
  );
}

export function moveArrayItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function reorderGoals(goals: readonly OnboardingGoal[], fromId: string, toId: string) {
  const fromIndex = goals.findIndex((goal) => goal.id === fromId);
  const toIndex = goals.findIndex((goal) => goal.id === toId);
  return assignGoalPriorities(moveArrayItem(goals, fromIndex, toIndex));
}

export function reorderSpendingPreferences(
  preferences: readonly SpendingPreference[],
  fromPreference: SpendingPreference,
  toPreference: SpendingPreference
) {
  return moveArrayItem(
    preferences,
    preferences.indexOf(fromPreference),
    preferences.indexOf(toPreference)
  );
}

export function isPastDate(value: string | null, now = new Date()): boolean {
  if (!value) return false;
  const target = new Date(`${value}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return target < today;
}

function validateNonNegativeMoney(value: number | null, label: string, errors: string[]) {
  if (value === null) {
    errors.push(`${label} is required.`);
    return;
  }

  if (value < 0) {
    errors.push(`${label} cannot be negative.`);
  }
}

export function validateOnboardingStep(
  survey: OnboardingSurveyData,
  step: OnboardingStepIndex,
  now = new Date()
): OnboardingStepValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (step === 0) {
    if (!survey.aboutYou.age || survey.aboutYou.age < 13) {
      errors.push("Enter an age of at least 13.");
    }
    if (!survey.aboutYou.location) errors.push("Choose a province or state.");
    if (!survey.aboutYou.employmentStatus) errors.push("Choose an employment status.");
    if (!survey.aboutYou.householdSize) errors.push("Choose a household size.");
  }

  if (step === 1) {
    validateNonNegativeMoney(survey.income.monthlyTakeHomeCents, "Monthly take-home income", errors);
    if (survey.income.monthlyTakeHomeCents === 0) {
      warnings.push("Zero income is allowed. The generated plan should focus on stability first.");
    }

    survey.income.additionalSources.forEach((source, index) => {
      if (!source.label.trim()) {
        errors.push(`Additional income source ${index + 1} needs a label.`);
      }
      if (source.monthlyAmountCents === null) {
        errors.push(`Additional income source ${index + 1} needs an amount.`);
      }
    });
  }

  if (step === 2) {
    validateNonNegativeMoney(survey.fixedExpenses.rentMortgageCents, "Rent or mortgage", errors);
    validateNonNegativeMoney(survey.fixedExpenses.utilitiesCents, "Utilities estimate", errors);
    validateNonNegativeMoney(survey.fixedExpenses.insuranceCents, "Insurance payments", errors);
    validateNonNegativeMoney(survey.fixedExpenses.loanPaymentsCents, "Loan payments", errors);

    const totalIncome = getTotalMonthlyIncomeCents(survey);
    const fixedExpenses = getTotalFixedExpensesCents(survey);
    if (totalIncome > 0 && fixedExpenses > totalIncome) {
      warnings.push("Fixed expenses are higher than monthly income. The plan should flag a cash-flow gap.");
    }
  }

  if (step === 3) {
    if (!survey.situation.savingsRange) errors.push("Choose an existing savings range.");
    if (survey.situation.currentlyInvests === null) errors.push("Tell us whether you currently invest.");
    if (
      survey.situation.currentlyInvests &&
      survey.situation.monthlyInvestmentCents === null
    ) {
      errors.push("Enter your monthly investment amount.");
    }
    if (!survey.situation.emergencyFundStatus) errors.push("Choose an emergency fund status.");
    survey.situation.debts.forEach((debt) => {
      if (debt.amountCents === null) {
        errors.push(`Enter the amount for ${debt.type.replaceAll("-", " ")} debt.`);
      }
    });
  }

  if (step === 4) {
    if (survey.goals.length === 0) {
      errors.push("Choose at least one goal.");
    }
    survey.goals.forEach((goal) => {
      if (goal.type === "custom" && !goal.customLabel?.trim()) {
        errors.push("Name your custom goal.");
      }
      if (isPastDate(goal.targetDate, now)) {
        errors.push(`${goal.label} has a target date in the past.`);
      }
    });
  }

  if (step === 5) {
    if (survey.preferences.spendingPreferenceRank.length !== DEFAULT_SPENDING_PREFERENCE_RANK.length) {
      errors.push("Rank every spending preference.");
    }
    if (!survey.preferences.riskTolerance) errors.push("Choose a risk tolerance.");
    if (!survey.preferences.handsOnLevel) errors.push("Choose a management style.");
  }

  return { errors, warnings };
}
