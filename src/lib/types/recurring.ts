import { Timestamp } from "firebase/firestore";

export type RecurringFrequency = "weekly" | "biweekly" | "monthly" | "yearly";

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
