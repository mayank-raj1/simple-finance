import { Timestamp } from "firebase/firestore";

export interface BudgetAllocation {
  categoryId: string;
  amount: number; // In cents
}

export interface Budget {
  id: string;
  month: number; // 1-12
  year: number;
  expectedIncome: number; // In cents
  allocations: BudgetAllocation[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BudgetFormData {
  month: number;
  year: number;
  expectedIncome: number;
  allocations: BudgetAllocation[];
}

export interface BudgetWithActuals extends Budget {
  actualIncome: number;
  actualExpenses: number;
  categoryActuals: Record<string, number>; // categoryId -> actual spending
}
