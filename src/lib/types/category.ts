import { Timestamp } from "firebase/firestore";

export type CategoryClassification = "income" | "expense";
export type CategoryType = "fixed" | "variable" | "financial" | "income" | "other";
export type BudgetRole = "need" | "want" | "saving" | "income" | "ignore";

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  type: CategoryType;
  budgetRole?: BudgetRole;
  parentId?: string; // For subcategories (max 2 levels)
  budgetAmount: number; // In cents
  isActive: boolean;
  isDefault: boolean;
  order: number;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface CategoryFormData {
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  type: CategoryType;
  budgetRole?: BudgetRole;
  parentId?: string;
  budgetAmount?: number; // In dollars when entered via UI
  isActive?: boolean;
}

export interface CategoryReorderItem {
  id: string;
  order: number;
}

export { DEFAULT_CATEGORIES } from "../data/defaultCategories";
