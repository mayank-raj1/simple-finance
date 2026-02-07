import { Timestamp } from "firebase/firestore";

export type CategoryClassification = "income" | "expense";
export type CategoryType = "fixed" | "variable" | "financial" | "income" | "other";

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  type?: CategoryType;
  parentId?: string; // For subcategories (max 2 levels)
  order: number;
  createdAt: Timestamp;
}

export interface CategoryFormData {
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  type?: CategoryType;
  parentId?: string;
}

export { DEFAULT_CATEGORIES } from "../data/defaultCategories";
