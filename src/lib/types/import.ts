export interface ParsedTransaction {
  id: string; // Temporary ID for React keys
  date: Date;
  name: string;
  rawDescription?: string;
  cleanedMerchant?: string;
  amount: number; // In cents, signed value (may be negative or positive); use with `type` to determine direction
  type: "income" | "expense";
  categoryId?: string;
  aiSuggestedCategoryId?: string;
  categorizationConfidence?: number;
  categorizationTier?: "green" | "yellow" | "red";
  categorizationSource?:
    | "memory"
    | "ai"
    | "rule"
    | "default"
    | "manual"
    | "fallback"
    | "user"
    | "user_override";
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
