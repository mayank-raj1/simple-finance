import { Timestamp } from "firebase/firestore";

export interface Transaction {
  id: string;
  type: "expense" | "income";
  name: string;
  amount: number; // Stored in cents (always positive)
  currency: string;
  date: Timestamp;
  categoryId?: string;
  tagIds: string[];
  notes?: string;
  excluded: boolean; // Exclude from totals/reports
  rawDescription?: string;
  cleanedMerchant?: string;
  categorizationConfidence?: number;
  categorizationSource?:
    | "memory"
    | "ai"
    | "rule"
    | "default"
    | "manual"
    | "fallback"
    | "user"
    | "user_override";
  categorizationTier?: "green" | "yellow" | "red";
  importSourceId?: string;
  importSourceName?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  // Denormalized fields for efficient queries
  categoryName?: string;
  categoryColor?: string;
  recurringTransactionId?: string;
  recurringOccurrenceKey?: string;
  recurringOccurrenceDate?: Timestamp;
}

export interface TransactionFormData {
  name: string;
  amount: number;
  date: Date;
  type: "income" | "expense";
  categoryId?: string;
  tagIds: string[];
  notes?: string;
  importSourceId?: string;
}

export interface TransactionFilters {
  importSourceId?: string;
  categoryId?: string;
  tagIds?: string[];
  type?: "income" | "expense";
  startDate?: Date;
  endDate?: Date;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
}
