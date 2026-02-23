import { Category } from "./category";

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
