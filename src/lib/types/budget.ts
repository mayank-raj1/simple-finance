import type { Timestamp } from "firebase/firestore";
import type { BudgetRole, Category, CategoryType } from "./category";

export interface BudgetCategoryCalculation {
  category: Category;
  spent: number; // cents
  budgeted: number; // cents
  utilization: number; // 0..N
  isOverBudget: boolean;
}

export interface BudgetCalculationResult {
  monthKey: string;
  income: number; // cents
  totalSpent: number; // cents
  totalBudgeted: number; // cents
  remaining: number; // cents
  savings: number; // cents
  overallUtilization: number; // 0..N
  exceedsIncome: boolean;
  categories: {
    fixed: BudgetCategoryCalculation[];
    variable: BudgetCategoryCalculation[];
    financial: BudgetCategoryCalculation[];
    income: BudgetCategoryCalculation[];
    other: BudgetCategoryCalculation[];
  };
  unbudgeted: BudgetCategoryCalculation[];
}

export type BudgetVerdict = "healthy" | "watch" | "over";
export type BudgetIncomeSource = "monthlyIncome" | "transactions" | "missing";
export type BudgetCutGoalDifficulty = "easy" | "medium" | "hard";
export type BudgetCutGoalStatus = "open" | "in_progress" | "done" | "skipped";
export type BudgetPlanStatus = "draft" | "accepted";
export type BudgetPlanSource = "generated" | "manual";

export interface BudgetSourceWindow {
  startMonthKey: string;
  endMonthKey: string;
  monthKeys: string[];
  monthCount: number;
}

export interface BudgetAssessmentOutlier {
  id: string;
  categoryId: string;
  categoryName: string;
  monthKey: string;
  amount: number; // cents
  replacementAmount: number; // cents
  reason: string;
}

export interface BudgetAssessmentDriver {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  budgetRole: BudgetRole;
  averageAmount: number; // cents
  recommendedAmount: number; // cents
  monthlyOpportunity: number; // cents
  rationale: string;
}

export interface BudgetPlanCategoryTarget {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryType: CategoryType;
  budgetRole: BudgetRole;
  existingDefaultAmount: number; // cents
  baselineAverage: number; // cents
  adjustedAverage: number; // cents
  currentMonthActual: number; // cents
  recommendedAmount: number; // cents
  monthlyChange: number; // cents, recommended - baseline average
  outlierAdjusted: boolean;
  confidence: "low" | "medium" | "high";
  rationale: string;
}

export interface BudgetCutGoal {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  budgetRole: BudgetRole;
  currentAverage: number; // cents
  targetAmount: number; // cents
  monthlySavings: number; // cents
  annualSavings: number; // cents
  difficulty: BudgetCutGoalDifficulty;
  status: BudgetCutGoalStatus;
  rationale: string;
}

export interface BudgetAssessment {
  targetMonthKey: string;
  sourceWindow: BudgetSourceWindow;
  verdict: BudgetVerdict;
  summary: string;
  income: number; // cents
  incomeSource: BudgetIncomeSource;
  missingIncome: boolean;
  averageMonthlySpend: number; // cents
  adjustedMonthlySpend: number; // cents
  totalRecommendedBudget: number; // cents
  monthlyGap: number; // cents, positive means spending above income
  potentialMonthlySavings: number; // cents
  topDrivers: BudgetAssessmentDriver[];
  outliers: BudgetAssessmentOutlier[];
  categoryTargets: BudgetPlanCategoryTarget[];
  warnings: string[];
}

export interface BudgetFrameworkBucket {
  role: "needs" | "wants" | "savings";
  label: string;
  targetPercent: number;
  targetAmount: number; // cents
  actualAmount: number; // cents
  actualPercent: number;
  deltaAmount: number; // cents, actual - target
}

export interface BudgetFrameworkDiagnostic {
  income: number; // cents
  incomeSource: BudgetIncomeSource;
  buckets: {
    needs: BudgetFrameworkBucket;
    wants: BudgetFrameworkBucket;
    savings: BudgetFrameworkBucket;
  };
  monthlySurplus: number; // cents
  warnings: string[];
}

export interface BudgetPlan {
  id?: string;
  monthKey: string;
  status: BudgetPlanStatus;
  source: BudgetPlanSource;
  sourceWindow: BudgetSourceWindow;
  assessmentSummary: string;
  assessment: BudgetAssessment;
  framework: BudgetFrameworkDiagnostic;
  categoryTargets: BudgetPlanCategoryTarget[];
  cutGoals: BudgetCutGoal[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GeneratedBudgetAssessmentResult {
  assessment: BudgetAssessment;
  framework: BudgetFrameworkDiagnostic;
  categoryTargets: BudgetPlanCategoryTarget[];
  cutGoals: BudgetCutGoal[];
  generatedPlan: BudgetPlan;
}
