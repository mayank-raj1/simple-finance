import { Timestamp } from "firebase/firestore";

export interface Transaction {
  id: string;
  accountId: string;
  name: string;
  amount: number; // Positive = expense, Negative = income (stored in cents)
  currency: string;
  date: Timestamp;
  categoryId?: string;
  tagIds: string[];
  notes?: string;
  excluded: boolean; // Exclude from totals/reports
  linkedTransactionId?: string; // ID of the paired transfer transaction
  isTransfer?: boolean; // Whether this is a transfer transaction
  createdAt: Timestamp;
  updatedAt: Timestamp;
  // Denormalized fields for efficient queries
  categoryName?: string;
  categoryColor?: string;
  accountName?: string;
}

export interface TransactionFormData {
  accountId: string;
  name: string;
  amount: number;
  date: Date;
  type: "income" | "expense";
  categoryId?: string;
  tagIds: string[];
  notes?: string;
}

export interface TransactionFilters {
  accountId?: string;
  categoryId?: string;
  tagIds?: string[];
  startDate?: Date;
  endDate?: Date;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
}
