export const IMPORT_CONFIDENCE_TIERS = ["green", "yellow", "red"] as const;
export type ImportConfidenceTier = (typeof IMPORT_CONFIDENCE_TIERS)[number];

export const IMPORT_DECISION_SOURCES = [
  "memory",
  "ai",
  "rule",
  "default",
  "manual",
  "fallback",
  "user",
  "user_override",
  "none",
] as const;
export type ImportDecisionSource = (typeof IMPORT_DECISION_SOURCES)[number];

export const IMPORT_MERCHANT_DECISION_SOURCES = [
  "memory",
  "ai",
  "manual",
  "fallback",
  "user_override",
] as const;
export type ImportMerchantDecisionSource = (typeof IMPORT_MERCHANT_DECISION_SOURCES)[number];

export interface ImportMerchantDecision {
  rawDescription: string;
  suggestedCleanedMerchant: string;
  finalCleanedMerchant: string;
  suggestedSource: ImportMerchantDecisionSource;
  finalSource: ImportMerchantDecisionSource;
  suggestedConfidence: number;
  finalConfidence: number;
  suggestedTier: ImportConfidenceTier;
  finalTier: ImportConfidenceTier;
}

export interface ImportCategoryDecision {
  suggestedCategoryId: string | null;
  finalCategoryId: string | null;
  suggestedSource: ImportDecisionSource;
  finalSource: ImportDecisionSource;
  suggestedConfidence: number;
  finalConfidence: number;
  suggestedTier: ImportConfidenceTier;
  finalTier: ImportConfidenceTier;
  ruleApplied: boolean;
  manualOverride: boolean;
}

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
  merchantDecision?: ImportMerchantDecision;
  categoryDecision?: ImportCategoryDecision;
  reviewIssues?: ParsedTransactionReviewIssue[];
}

export interface ParsedTransactionReviewIssue {
  field: "date" | "merchant" | "amount" | "type" | "notes";
  message: string;
  severity: "error" | "warning";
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
