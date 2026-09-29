import type { GeneratedBudgetAssessmentResult } from "@/lib/types/budget";
import { ensureDefaultCategoriesSeeded, getCategories } from "@/lib/services/categoryService";
import { getMonthlyIncome } from "@/lib/services/incomeService";
import { getTransactions } from "@/lib/services/transactionService";
import {
  buildBudgetCoachPlan,
  getBudgetSourceWindow,
  getMonthDateRange,
  toBudgetMonthKey,
} from "@/lib/services/budgetCoachEngine";

export async function generateBudgetAssessment(
  userId: string,
  targetMonth: Date
): Promise<GeneratedBudgetAssessmentResult> {
  const targetMonthStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
  const monthKey = toBudgetMonthKey(targetMonthStart);
  const sourceWindow = getBudgetSourceWindow(targetMonthStart);
  const baselineStart = getMonthDateRange(sourceWindow.startMonthKey).startDate;
  const baselineEnd = getMonthDateRange(sourceWindow.endMonthKey).endDate;
  const targetRange = getMonthDateRange(monthKey);

  await ensureDefaultCategoriesSeeded(userId);

  const [categories, baselineTransactions, targetMonthTransactions, monthlyIncome] =
    await Promise.all([
      getCategories(userId),
      getTransactions(userId, { startDate: baselineStart, endDate: baselineEnd }, null),
      getTransactions(
        userId,
        { startDate: targetRange.startDate, endDate: targetRange.endDate },
        null
      ),
      getMonthlyIncome(userId, monthKey),
    ]);

  return buildBudgetCoachPlan({
    categories,
    explicitMonthlyIncome: monthlyIncome?.amount ?? null,
    targetMonth: targetMonthStart,
    targetMonthTransactions,
    baselineTransactions,
  });
}
