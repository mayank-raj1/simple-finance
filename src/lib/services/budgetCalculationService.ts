import type { Category } from "../types/category";
import type { Transaction } from "../types/transaction";
import type {
  BudgetCalculationResult,
  BudgetCategoryCalculation,
  BudgetPlan,
} from "../types/budget";

function toMonthKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

function calculateCategoryUtilization(
  category: Category,
  spent: number,
  planTargets?: Map<string, number>
): BudgetCategoryCalculation {
  const budgeted = Math.max(
    0,
    planTargets?.get(category.id) ?? category.budgetAmount ?? 0
  );
  const utilization = budgeted > 0 ? spent / budgeted : 0;

  return {
    category,
    spent,
    budgeted,
    utilization,
    isOverBudget: budgeted > 0 && spent > budgeted,
  };
}

export function calculateBudgetForMonth(
  monthDate: Date,
  categories: Category[],
  transactions: Transaction[],
  monthlyIncome: number,
  budgetPlan?: Pick<BudgetPlan, "categoryTargets"> | null
): BudgetCalculationResult {
  const monthKey = toMonthKey(monthDate);
  const categorySpendMap = new Map<string, number>();
  const planTargets = budgetPlan
    ? new Map(
        budgetPlan.categoryTargets.map((target) => [
          target.categoryId,
          target.recommendedAmount,
        ])
      )
    : undefined;
  let totalSpent = 0;

  for (const transaction of transactions) {
    if (transaction.excluded || transaction.type !== "expense") {
      continue;
    }

    totalSpent += transaction.amount;
    if (transaction.categoryId) {
      categorySpendMap.set(
        transaction.categoryId,
        (categorySpendMap.get(transaction.categoryId) || 0) + transaction.amount
      );
    }
  }

  const activeCategories = categories.filter((category) => category.isActive);
  const calculations = activeCategories.map((category) =>
    calculateCategoryUtilization(
      category,
      categorySpendMap.get(category.id) || 0,
      planTargets
    )
  );

  const grouped = {
    fixed: calculations.filter((item) => item.category.type === "fixed"),
    variable: calculations.filter((item) => item.category.type === "variable"),
    financial: calculations.filter((item) => item.category.type === "financial"),
    income: calculations.filter((item) => item.category.type === "income"),
    other: calculations.filter((item) => item.category.type === "other"),
  };

  const totalBudgeted = calculations
    .filter((item) => item.category.classification === "expense")
    .reduce((sum, item) => sum + item.budgeted, 0);
  const overallUtilization = totalBudgeted > 0 ? totalSpent / totalBudgeted : 0;
  const remaining = monthlyIncome - totalSpent;
  const savings = Math.max(remaining, 0);
  const unbudgeted = calculations.filter(
    (item) =>
      item.category.classification === "expense" &&
      item.budgeted === 0 &&
      item.spent > 0
  );

  return {
    monthKey,
    income: monthlyIncome,
    totalSpent,
    totalBudgeted,
    remaining,
    savings,
    overallUtilization,
    exceedsIncome: totalBudgeted > monthlyIncome && monthlyIncome > 0,
    categories: grouped,
    unbudgeted,
  };
}
