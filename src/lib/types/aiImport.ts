export type ConfidenceTier = "green" | "yellow" | "red";

export interface MerchantCleanupResult {
  rawDescription: string;
  rawPattern: string;
  cleanedName: string;
  confidence: number;
  tier: ConfidenceTier;
  source: "memory" | "ai" | "fallback" | "user";
  categoryId: string | null;
  subcategory: string | null;
  affectedTransactions?: number;
}

export interface CategorizationResult {
  rawDescription: string;
  rawPattern: string;
  cleanedMerchant: string;
  categoryId: string | null;
  confidence: number;
  tier: ConfidenceTier;
  source: "memory" | "ai" | "default";
  subcategory: string | null;
}

export interface CleanupBatchItem {
  id: string;
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
}

export interface CategorizeBatchItem {
  id: string;
  rawDescription: string;
  cleanedMerchant?: string;
  type?: "expense" | "income";
}
