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
