export interface ParsedTransaction {
  id: string; // Temporary ID for React keys
  date: Date;
  name: string;
  amount: number; // In cents, positive = expense, negative = income
  type: "income" | "expense";
  categoryId?: string;
  tagIds?: string[];
  notes?: string;
  selected: boolean; // Whether to include in import
  ruleApplied?: boolean; // Whether a rule was applied to this transaction
}

export type ImportStatus =
  | "uploading"
  | "parsing"
  | "previewing"
  | "importing"
  | "complete"
  | "error";

export interface ImportSummary {
  totalRows: number;
  selectedRows: number;
  totalAmount: number;
}
