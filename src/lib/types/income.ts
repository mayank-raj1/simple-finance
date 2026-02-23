import { Timestamp } from "firebase/firestore";

export interface MonthlyIncome {
  id: string; // YYYY-MM format
  amount: number; // In cents
  currency: string;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MonthlyIncomeFormData {
  amount: number; // In dollars (converted to cents on save)
  currency?: string;
  notes?: string;
}

export type ImportSourceType = "credit_card" | "debit" | "manual";

export interface ImportSource {
  id: string;
  name: string;
  type: ImportSourceType;
  color: string;
  icon: string;
  categoryWeights: Record<string, number>;
  defaultCategory: string | null;
  lastUsedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ImportSourceFormData {
  name: string;
  type: ImportSourceType;
  color?: string;
  icon?: string;
  categoryWeights?: Record<string, number>;
  defaultCategory?: string | null;
}
