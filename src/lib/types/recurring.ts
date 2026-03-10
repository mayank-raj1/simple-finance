import { Timestamp } from "firebase/firestore";

export type RecurringFrequency = "weekly" | "biweekly" | "monthly" | "yearly";

export interface RecurringPattern {
  merchantName: string;
  averageAmount: number; // In cents
  frequency: RecurringFrequency;
  lastDate: Date;
  nextExpected: Date;
  transactionCount: number;
  confidence: number; // 0-1 (higher is more confident)
  transactionIds: string[]; // IDs of transactions that make up this pattern
}

export interface RecurringGroup {
  normalizedName: string;
  transactions: Array<{
    id: string;
    name: string;
    amount: number;
    date: Date;
  }>;
}

export type RecurringTransactionType = "expense" | "income";

export interface RecurringTransaction {
  id: string;
  name: string;
  type: RecurringTransactionType;
  amount: number; // Stored in cents
  currency: string;
  frequency: RecurringFrequency;
  startDate: Timestamp;
  dayOfMonth?: number | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryColor?: string | null;
  notes?: string | null;
  isActive: boolean;
  lastGeneratedDate?: Timestamp | null;
  nextOccurrenceDate: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RecurringTransactionFormData {
  name: string;
  type: RecurringTransactionType;
  amount: number; // Entered in dollars via UI/service callers
  frequency: RecurringFrequency;
  startDate: Date;
  dayOfMonth?: number;
  categoryId?: string;
  notes?: string;
  isActive?: boolean;
}

export interface RecurringTransactionUpdateData
  extends Partial<RecurringTransactionFormData> {
  isActive?: boolean;
}
