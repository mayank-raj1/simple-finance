import type {
  BudgetAssessment,
  BudgetAssessmentDriver,
  BudgetAssessmentOutlier,
  BudgetCutGoal,
  BudgetFrameworkBucket,
  BudgetFrameworkDiagnostic,
  BudgetIncomeSource,
  BudgetPlan,
  BudgetPlanCategoryTarget,
  BudgetSourceWindow,
  BudgetVerdict,
  GeneratedBudgetAssessmentResult,
} from "@/lib/types/budget";
import type { BudgetRole, Category, CategoryType } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import { inferBudgetRole } from "@/lib/utils/budgetRole";

const UNCATEGORIZED_ID = "uncategorized";
const OUTLIER_MINIMUM_DELTA = 15_000;
const OUTLIER_MEDIAN_MULTIPLIER = 1.8;
const CUT_GOAL_MINIMUM = 2_500;
const TARGET_ROUNDING_INCREMENT = 500;

interface BudgetCoachInput {
  categories: Category[];
  explicitMonthlyIncome?: number | null;
  targetMonth: Date;
  targetMonthTransactions: Transaction[];
  baselineTransactions: Transaction[];
}

interface CategorySpendSummary {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryType: CategoryType;
  budgetRole: BudgetRole;
  existingDefaultAmount: number;
  monthlyTotals: Map<string, number>;
  currentMonthActual: number;
  recurringMonthlyTotals: Map<string, number>;
  merchantMonthlyTotals: Map<string, Map<string, number>>;
}

export function toBudgetMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function getBudgetSourceWindow(
  targetMonth: Date,
  monthCount: number = 3
): BudgetSourceWindow {
  const targetStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
  const monthKeys = Array.from({ length: monthCount }, (_, index) => {
    const value = new Date(
      targetStart.getFullYear(),
      targetStart.getMonth() - monthCount + index,
      1
    );

    return toBudgetMonthKey(value);
  });

  return {
    startMonthKey: monthKeys[0] || toBudgetMonthKey(targetStart),
    endMonthKey: monthKeys[monthKeys.length - 1] || toBudgetMonthKey(targetStart),
    monthKeys,
    monthCount: monthKeys.length,
  };
}

export function getMonthDateRange(monthKey: string): { startDate: Date; endDate: Date } {
  const [year, month] = monthKey.split("-").map(Number);
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  return { startDate, endDate };
}

function getTransactionDate(transaction: Transaction): Date {
  return transaction.date.toDate();
}

function getSpendMerchant(transaction: Transaction): string {
  return transaction.cleanedMerchant?.trim() || transaction.name.trim() || "Spending";
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function roundToIncrement(value: number, increment: number): number {
  if (value <= 0) {
    return 0;
  }

  return Math.round(value / increment) * increment;
}

function sanitizeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function isExpenseBudgetRole(role: BudgetRole): boolean {
  return role === "need" || role === "want" || role === "saving";
}

function buildSummaryForCategory(category: Category): CategorySpendSummary {
  const budgetRole = category.budgetRole ?? inferBudgetRole(category);

  return {
    categoryId: category.id,
    categoryName: category.name,
    categoryColor: category.color,
    categoryType: category.type,
    budgetRole,
    existingDefaultAmount: Math.max(0, category.budgetAmount || 0),
    monthlyTotals: new Map(),
    currentMonthActual: 0,
    recurringMonthlyTotals: new Map(),
    merchantMonthlyTotals: new Map(),
  };
}

function buildSummaryForTransaction(
  transaction: Transaction,
  categoryById: Map<string, Category>
): CategorySpendSummary {
  const category = transaction.categoryId ? categoryById.get(transaction.categoryId) : undefined;
  const categoryId = transaction.categoryId || UNCATEGORIZED_ID;
  const budgetRole = category?.budgetRole ?? (category ? inferBudgetRole(category) : "want");

  return {
    categoryId,
    categoryName: category?.name || transaction.categoryName || "Uncategorized",
    categoryColor: category?.color || transaction.categoryColor || "#94A3B8",
    categoryType: category?.type || "other",
    budgetRole,
    existingDefaultAmount: Math.max(0, category?.budgetAmount || 0),
    monthlyTotals: new Map(),
    currentMonthActual: 0,
    recurringMonthlyTotals: new Map(),
    merchantMonthlyTotals: new Map(),
  };
}

function getOrCreateSummary(
  summaries: Map<string, CategorySpendSummary>,
  transaction: Transaction,
  categoryById: Map<string, Category>
): CategorySpendSummary {
  const categoryId = transaction.categoryId || UNCATEGORIZED_ID;
  const existing = summaries.get(categoryId);

  if (existing) {
    return existing;
  }

  const next = buildSummaryForTransaction(transaction, categoryById);
  summaries.set(categoryId, next);
  return next;
}

function addBaselineTransaction(
  summary: CategorySpendSummary,
  transaction: Transaction,
  monthKey: string
): void {
  summary.monthlyTotals.set(
    monthKey,
    (summary.monthlyTotals.get(monthKey) || 0) + transaction.amount
  );

  if (transaction.recurringTransactionId) {
    summary.recurringMonthlyTotals.set(
      monthKey,
      (summary.recurringMonthlyTotals.get(monthKey) || 0) + transaction.amount
    );
  }

  const merchant = getSpendMerchant(transaction);
  const merchantTotals = summary.merchantMonthlyTotals.get(monthKey) ?? new Map<string, number>();
  merchantTotals.set(merchant, (merchantTotals.get(merchant) || 0) + transaction.amount);
  summary.merchantMonthlyTotals.set(monthKey, merchantTotals);
}

function addCurrentMonthTransaction(
  summary: CategorySpendSummary,
  transaction: Transaction
): void {
  summary.currentMonthActual += transaction.amount;
}

function getTopMerchantForMonth(summary: CategorySpendSummary, monthKey: string): string | null {
  const merchantTotals = summary.merchantMonthlyTotals.get(monthKey);

  if (!merchantTotals || merchantTotals.size === 0) {
    return null;
  }

  return Array.from(merchantTotals.entries()).sort(
    ([, leftAmount], [, rightAmount]) => rightAmount - leftAmount
  )[0][0];
}

function detectOutlier(
  summary: CategorySpendSummary,
  sourceWindow: BudgetSourceWindow,
  monthlyValues: number[]
): { adjustedValues: number[]; outlier: BudgetAssessmentOutlier | null } {
  if (monthlyValues.length === 0) {
    return { adjustedValues: monthlyValues, outlier: null };
  }

  const maxAmount = Math.max(...monthlyValues);
  const maxIndex = monthlyValues.indexOf(maxAmount);
  const outlierMonthKey = sourceWindow.monthKeys[maxIndex];
  const medianAmount = median(monthlyValues);
  const recurringAmount = summary.recurringMonthlyTotals.get(outlierMonthKey) || 0;
  const isRecurringSpike = maxAmount > 0 && recurringAmount / maxAmount >= 0.5;
  const isOutlier =
    maxAmount - medianAmount >= OUTLIER_MINIMUM_DELTA &&
    maxAmount > Math.max(OUTLIER_MINIMUM_DELTA, medianAmount * OUTLIER_MEDIAN_MULTIPLIER) &&
    !isRecurringSpike;

  if (!isOutlier) {
    return { adjustedValues: monthlyValues, outlier: null };
  }

  const adjustedValues = [...monthlyValues];
  adjustedValues[maxIndex] = medianAmount;
  const merchant = getTopMerchantForMonth(summary, outlierMonthKey);

  return {
    adjustedValues,
    outlier: {
      id: `outlier-${sanitizeId(summary.categoryId)}-${outlierMonthKey}`,
      categoryId: summary.categoryId,
      categoryName: summary.categoryName,
      monthKey: outlierMonthKey,
      amount: maxAmount,
      replacementAmount: medianAmount,
      reason: merchant
        ? `${merchant} made ${outlierMonthKey} unusually high.`
        : `${outlierMonthKey} was unusually high for this category.`,
    },
  };
}

function getRecommendationFactor(role: BudgetRole, pressureRatio: number): number {
  if (role === "saving") {
    return 1;
  }

  if (role === "need") {
    return pressureRatio > 1 ? 0.96 : 1;
  }

  if (role === "want") {
    if (pressureRatio > 1.1) return 0.72;
    if (pressureRatio > 0.95) return 0.82;
    return 0.9;
  }

  return 0;
}

function recommendAmount(
  role: BudgetRole,
  adjustedAverage: number,
  existingDefaultAmount: number,
  pressureRatio: number
): number {
  if (!isExpenseBudgetRole(role)) {
    return 0;
  }

  if (role === "saving") {
    return roundToIncrement(Math.max(existingDefaultAmount, adjustedAverage), TARGET_ROUNDING_INCREMENT);
  }

  if (adjustedAverage <= 0) {
    return roundToIncrement(existingDefaultAmount, TARGET_ROUNDING_INCREMENT);
  }

  const factor = getRecommendationFactor(role, pressureRatio);
  const factorTarget = adjustedAverage * factor;
  const blendedTarget =
    existingDefaultAmount > 0 && existingDefaultAmount < adjustedAverage
      ? Math.max(existingDefaultAmount, factorTarget)
      : Math.min(
          existingDefaultAmount > 0 ? existingDefaultAmount : adjustedAverage,
          Math.max(factorTarget, role === "need" ? adjustedAverage : 0)
        );

  return roundToIncrement(blendedTarget, TARGET_ROUNDING_INCREMENT);
}

function getTargetConfidence(
  baselineAverage: number,
  outlierAdjusted: boolean,
  sourceWindow: BudgetSourceWindow
): BudgetPlanCategoryTarget["confidence"] {
  if (baselineAverage <= 0 || sourceWindow.monthCount < 3) {
    return "low";
  }

  if (outlierAdjusted) {
    return "medium";
  }

  return "high";
}

function getTargetRationale(
  role: BudgetRole,
  baselineAverage: number,
  recommendedAmount: number,
  outlierAdjusted: boolean
): string {
  if (role === "saving") {
    return "Savings categories preserve the stronger of current defaults and recent transfer behavior.";
  }

  if (baselineAverage <= 0) {
    return "No recent baseline spend; keeping the existing default as the fallback target.";
  }

  const delta = baselineAverage - recommendedAmount;

  if (delta <= 0) {
    return outlierAdjusted
      ? "Recent activity included a spike, but the adjusted baseline does not call for a cut."
      : "Recent activity is already close to the practical target.";
  }

  return outlierAdjusted
    ? "A recent spike was downweighted before setting a practical stretch target."
    : "Practical stretch target based on the last three full months.";
}

function getDifficulty(monthlySavings: number): BudgetCutGoal["difficulty"] {
  if (monthlySavings <= 5_000) {
    return "easy";
  }

  if (monthlySavings <= 20_000) {
    return "medium";
  }

  return "hard";
}

function buildCutGoals(targets: BudgetPlanCategoryTarget[], monthKey: string): BudgetCutGoal[] {
  return targets
    .filter((target) => target.budgetRole === "want" || target.budgetRole === "need")
    .map((target) => {
      const monthlySavings = Math.max(0, target.baselineAverage - target.recommendedAmount);

      return {
        id: `cut-${monthKey}-${sanitizeId(target.categoryId)}`,
        categoryId: target.categoryId,
        categoryName: target.categoryName,
        categoryColor: target.categoryColor,
        budgetRole: target.budgetRole,
        currentAverage: target.baselineAverage,
        targetAmount: target.recommendedAmount,
        monthlySavings,
        annualSavings: monthlySavings * 12,
        difficulty: getDifficulty(monthlySavings),
        status: "open" as const,
        rationale:
          target.budgetRole === "need"
            ? "Small trim on essential spending; avoid disruption unless the vendor or bill is clearly negotiable."
            : "Flexible spending category with enough history to create a trackable cut goal.",
      };
    })
    .filter((goal) => goal.monthlySavings >= CUT_GOAL_MINIMUM)
    .sort((left, right) => right.monthlySavings - left.monthlySavings);
}

function buildDriver(target: BudgetPlanCategoryTarget): BudgetAssessmentDriver {
  const monthlyOpportunity = Math.max(0, target.baselineAverage - target.recommendedAmount);

  return {
    categoryId: target.categoryId,
    categoryName: target.categoryName,
    categoryColor: target.categoryColor,
    budgetRole: target.budgetRole,
    averageAmount: target.baselineAverage,
    recommendedAmount: target.recommendedAmount,
    monthlyOpportunity,
    rationale: target.rationale,
  };
}

function resolveIncome(
  explicitMonthlyIncome: number | null | undefined,
  baselineTransactions: Transaction[],
  targetMonthTransactions: Transaction[],
  sourceWindow: BudgetSourceWindow
): { amount: number; source: BudgetIncomeSource } {
  if (explicitMonthlyIncome && explicitMonthlyIncome > 0) {
    return { amount: explicitMonthlyIncome, source: "monthlyIncome" };
  }

  const baselineIncome = baselineTransactions.reduce((sum, transaction) => {
    if (transaction.excluded || transaction.type !== "income") {
      return sum;
    }

    return sum + transaction.amount;
  }, 0);
  const baselineAverageIncome =
    sourceWindow.monthCount > 0 ? Math.round(baselineIncome / sourceWindow.monthCount) : 0;

  if (baselineAverageIncome > 0) {
    return { amount: baselineAverageIncome, source: "transactions" };
  }

  const targetIncome = targetMonthTransactions.reduce((sum, transaction) => {
    if (transaction.excluded || transaction.type !== "income") {
      return sum;
    }

    return sum + transaction.amount;
  }, 0);

  if (targetIncome > 0) {
    return { amount: targetIncome, source: "transactions" };
  }

  return { amount: 0, source: "missing" };
}

function buildFrameworkBucket(
  role: BudgetFrameworkBucket["role"],
  label: string,
  targetPercent: number,
  income: number,
  actualAmount: number
): BudgetFrameworkBucket {
  const targetAmount = Math.round(income * targetPercent);

  return {
    role,
    label,
    targetPercent,
    targetAmount,
    actualAmount,
    actualPercent: income > 0 ? Math.round((actualAmount / income) * 1000) / 10 : 0,
    deltaAmount: actualAmount - targetAmount,
  };
}

function buildFrameworkDiagnostic(
  income: number,
  incomeSource: BudgetIncomeSource,
  targets: BudgetPlanCategoryTarget[],
  averageMonthlySpend: number
): BudgetFrameworkDiagnostic {
  const needsAmount = targets
    .filter((target) => target.budgetRole === "need")
    .reduce((sum, target) => sum + target.baselineAverage, 0);
  const wantsAmount = targets
    .filter((target) => target.budgetRole === "want")
    .reduce((sum, target) => sum + target.baselineAverage, 0);
  const savingTransfers = targets
    .filter((target) => target.budgetRole === "saving")
    .reduce((sum, target) => sum + target.baselineAverage, 0);
  const surplus = Math.max(0, income - averageMonthlySpend);
  const savingsAmount = savingTransfers + surplus;
  const warnings =
    income > 0
      ? []
      : ["Add monthly income or income transactions to make 50/30/20 diagnostics meaningful."];

  return {
    income,
    incomeSource,
    buckets: {
      needs: buildFrameworkBucket("needs", "Needs", 0.5, income, needsAmount),
      wants: buildFrameworkBucket("wants", "Wants", 0.3, income, wantsAmount),
      savings: buildFrameworkBucket("savings", "Savings", 0.2, income, savingsAmount),
    },
    monthlySurplus: income - averageMonthlySpend,
    warnings,
  };
}

function getVerdict(
  income: number,
  adjustedMonthlySpend: number,
  potentialMonthlySavings: number
): BudgetVerdict {
  if (income <= 0) {
    return adjustedMonthlySpend > 0 ? "watch" : "healthy";
  }

  if (adjustedMonthlySpend > income * 1.05) {
    return "over";
  }

  if (adjustedMonthlySpend > income * 0.9 || potentialMonthlySavings > income * 0.05) {
    return "watch";
  }

  return "healthy";
}

function getAssessmentSummary(
  verdict: BudgetVerdict,
  missingIncome: boolean,
  monthlyGap: number,
  potentialMonthlySavings: number
): string {
  if (missingIncome) {
    return "Income is missing, so this is a category-only budget assessment.";
  }

  if (verdict === "over") {
    return `Baseline spending is above income; the practical plan targets ${Math.round(
      potentialMonthlySavings / 100
    ).toLocaleString()} dollars in monthly savings.`;
  }

  if (verdict === "watch") {
    return monthlyGap > 0
      ? "Spending is close to income; use the stretch targets before it turns into an overspend month."
      : "The plan is workable, but a few flexible categories still have room to tighten.";
  }

  return "Baseline spending is inside the current income envelope.";
}

export function buildBudgetCoachPlan(input: BudgetCoachInput): GeneratedBudgetAssessmentResult {
  const targetMonth = new Date(input.targetMonth.getFullYear(), input.targetMonth.getMonth(), 1);
  const monthKey = toBudgetMonthKey(targetMonth);
  const sourceWindow = getBudgetSourceWindow(targetMonth);
  const categoryById = new Map(input.categories.map((category) => [category.id, category]));
  const summaries = new Map<string, CategorySpendSummary>();

  for (const category of input.categories) {
    const budgetRole = category.budgetRole ?? inferBudgetRole(category);
    const shouldTrack =
      category.classification === "expense" &&
      category.isActive &&
      isExpenseBudgetRole(budgetRole);

    if (shouldTrack) {
      summaries.set(category.id, buildSummaryForCategory(category));
    }
  }

  for (const transaction of input.baselineTransactions) {
    if (transaction.excluded || transaction.type !== "expense") {
      continue;
    }

    const summary = getOrCreateSummary(summaries, transaction, categoryById);
    if (!isExpenseBudgetRole(summary.budgetRole)) {
      continue;
    }

    addBaselineTransaction(summary, transaction, toBudgetMonthKey(getTransactionDate(transaction)));
  }

  for (const transaction of input.targetMonthTransactions) {
    if (transaction.excluded || transaction.type !== "expense") {
      continue;
    }

    const summary = getOrCreateSummary(summaries, transaction, categoryById);
    if (!isExpenseBudgetRole(summary.budgetRole)) {
      continue;
    }

    addCurrentMonthTransaction(summary, transaction);
  }

  const incomeResult = resolveIncome(
    input.explicitMonthlyIncome,
    input.baselineTransactions,
    input.targetMonthTransactions,
    sourceWindow
  );

  const preliminaryAdjustedSpend = Array.from(summaries.values()).reduce((sum, summary) => {
    const rawValues = sourceWindow.monthKeys.map(
      (sourceMonthKey) => summary.monthlyTotals.get(sourceMonthKey) || 0
    );
    const { adjustedValues } = detectOutlier(summary, sourceWindow, rawValues);

    return sum + average(adjustedValues);
  }, 0);
  const pressureRatio = incomeResult.amount > 0 ? preliminaryAdjustedSpend / incomeResult.amount : 1;
  const outliers: BudgetAssessmentOutlier[] = [];

  const categoryTargets = Array.from(summaries.values())
    .map((summary): BudgetPlanCategoryTarget => {
      const rawValues = sourceWindow.monthKeys.map(
        (sourceMonthKey) => summary.monthlyTotals.get(sourceMonthKey) || 0
      );
      const { adjustedValues, outlier } = detectOutlier(summary, sourceWindow, rawValues);
      const baselineAverage = Math.round(average(rawValues));
      const adjustedAverage = Math.round(average(adjustedValues));
      const recommendedAmount = recommendAmount(
        summary.budgetRole,
        adjustedAverage,
        summary.existingDefaultAmount,
        pressureRatio
      );

      if (outlier) {
        outliers.push(outlier);
      }

      return {
        categoryId: summary.categoryId,
        categoryName: summary.categoryName,
        categoryColor: summary.categoryColor,
        categoryType: summary.categoryType,
        budgetRole: summary.budgetRole,
        existingDefaultAmount: summary.existingDefaultAmount,
        baselineAverage,
        adjustedAverage,
        currentMonthActual: summary.currentMonthActual,
        recommendedAmount,
        monthlyChange: recommendedAmount - baselineAverage,
        outlierAdjusted: Boolean(outlier),
        confidence: getTargetConfidence(baselineAverage, Boolean(outlier), sourceWindow),
        rationale: getTargetRationale(
          summary.budgetRole,
          baselineAverage,
          recommendedAmount,
          Boolean(outlier)
        ),
      };
    })
    .filter(
      (target) =>
        target.baselineAverage > 0 ||
        target.currentMonthActual > 0 ||
        target.existingDefaultAmount > 0 ||
        target.recommendedAmount > 0
    )
    .sort((left, right) => right.baselineAverage - left.baselineAverage);

  const averageMonthlySpend = categoryTargets.reduce(
    (sum, target) => sum + target.baselineAverage,
    0
  );
  const adjustedMonthlySpend = categoryTargets.reduce(
    (sum, target) => sum + target.adjustedAverage,
    0
  );
  const totalRecommendedBudget = categoryTargets.reduce(
    (sum, target) => sum + target.recommendedAmount,
    0
  );
  const cutGoals = buildCutGoals(categoryTargets, monthKey);
  const potentialMonthlySavings = cutGoals.reduce((sum, goal) => sum + goal.monthlySavings, 0);
  const monthlyGap =
    incomeResult.amount > 0 ? Math.max(0, adjustedMonthlySpend - incomeResult.amount) : 0;
  const verdict = getVerdict(incomeResult.amount, adjustedMonthlySpend, potentialMonthlySavings);
  const warnings: string[] = [];

  if (incomeResult.source === "missing") {
    warnings.push("Missing income: using category history only until income is set.");
  }

  if (averageMonthlySpend === 0) {
    warnings.push("No baseline expense history found for the last three full months.");
  }

  if (categoryTargets.length === 0) {
    warnings.push("No active expense categories are available for budget coaching.");
  }

  const assessment: BudgetAssessment = {
    targetMonthKey: monthKey,
    sourceWindow,
    verdict,
    summary: getAssessmentSummary(
      verdict,
      incomeResult.source === "missing",
      monthlyGap,
      potentialMonthlySavings
    ),
    income: incomeResult.amount,
    incomeSource: incomeResult.source,
    missingIncome: incomeResult.source === "missing",
    averageMonthlySpend,
    adjustedMonthlySpend,
    totalRecommendedBudget,
    monthlyGap,
    potentialMonthlySavings,
    topDrivers: categoryTargets
      .map(buildDriver)
      .filter((driver) => driver.monthlyOpportunity >= CUT_GOAL_MINIMUM)
      .sort((left, right) => right.monthlyOpportunity - left.monthlyOpportunity)
      .slice(0, 5),
    outliers,
    categoryTargets,
    warnings,
  };
  const framework = buildFrameworkDiagnostic(
    incomeResult.amount,
    incomeResult.source,
    categoryTargets,
    averageMonthlySpend
  );
  const generatedPlan: BudgetPlan = {
    id: monthKey,
    monthKey,
    status: "draft",
    source: "generated",
    sourceWindow,
    assessmentSummary: assessment.summary,
    assessment,
    framework,
    categoryTargets,
    cutGoals,
  };

  return {
    assessment,
    framework,
    categoryTargets,
    cutGoals,
    generatedPlan,
  };
}
