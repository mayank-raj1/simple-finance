import type { Timestamp } from "firebase/firestore";

export const ONBOARDING_SURVEY_VERSION = 1;
export const ONBOARDING_TOTAL_STEPS = 7;

export type OnboardingStepIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type EmploymentStatus =
  | "full-time"
  | "part-time"
  | "self-employed"
  | "student"
  | "unemployed";

export type HouseholdSize = "just-me" | "couple" | "family-with-kids";

export type IncomeConsistency = "consistent" | "variable";

export type SavingsRange =
  | "none"
  | "under-1k"
  | "1k-10k"
  | "10k-50k"
  | "50k-plus";

export type DebtType = "credit-card" | "student-loan" | "car-loan" | "mortgage";

export type EmergencyFundStatus =
  | "none"
  | "partial-1-3mo"
  | "full-3-6mo"
  | "robust-6mo-plus";

export type GoalType =
  | "emergency-fund"
  | "pay-off-debt"
  | "home-down-payment"
  | "car"
  | "vacation"
  | "education"
  | "wedding"
  | "investments"
  | "early-retirement"
  | "business"
  | "custom";

export type SpendingPreference =
  | "save-aggressively"
  | "live-comfortably"
  | "pay-off-debt"
  | "grow-investments"
  | "balanced";

export type RiskTolerance = "conservative" | "moderate" | "aggressive";

export type HandsOnLevel = "set-and-forget" | "monthly-review" | "weekly-management";

export type PlanGenerationStatus = "idle" | "requested" | "error" | "generated";

export interface AdditionalIncomeSource {
  id: string;
  label: string;
  monthlyAmountCents: number | null;
}

export interface DebtEntry {
  type: DebtType;
  amountCents: number | null;
}

export interface OnboardingGoal {
  id: string;
  type: GoalType;
  label: string;
  customLabel?: string;
  targetAmountCents: number | null;
  targetDate: string | null;
  priority: number;
}

export interface OnboardingSurveyData {
  version: number;
  currentStep: OnboardingStepIndex;
  currency: string;
  aboutYou: {
    age: number | null;
    location: string;
    employmentStatus: EmploymentStatus | "";
    householdSize: HouseholdSize | "";
  };
  income: {
    monthlyTakeHomeCents: number | null;
    consistency: IncomeConsistency;
    additionalSources: AdditionalIncomeSource[];
  };
  fixedExpenses: {
    rentMortgageCents: number | null;
    utilitiesCents: number | null;
    insuranceCents: number | null;
    loanPaymentsCents: number | null;
    subscriptionsCents: number | null;
  };
  situation: {
    savingsRange: SavingsRange | "";
    debts: DebtEntry[];
    currentlyInvests: boolean | null;
    monthlyInvestmentCents: number | null;
    emergencyFundStatus: EmergencyFundStatus | "";
  };
  goals: OnboardingGoal[];
  preferences: {
    spendingPreferenceRank: SpendingPreference[];
    untouchableCategories: string[];
    riskTolerance: RiskTolerance | "";
    handsOnLevel: HandsOnLevel | "";
  };
  generationStatus: PlanGenerationStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  completedAt?: Timestamp;
  generationRequestedAt?: Timestamp;
}

export interface OnboardingStepValidation {
  errors: string[];
  warnings: string[];
}
