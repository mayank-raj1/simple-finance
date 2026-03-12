import { z } from "zod";

export type ConfidenceTier = "green" | "yellow" | "red";
export const confidenceTierSchema = z.enum(["green", "yellow", "red"]);

export interface MerchantCleanupResult {
  rawDescription: string;
  rawPattern: string;
  cleanedName: string;
  confidence: number;
  tier: ConfidenceTier;
  source: "memory" | "ai" | "fallback" | "user_override";
  categoryId: string | null;
  subcategory: string | null;
  affectedTransactions?: number;
  categorization?: CategorizationResult;
}

export const merchantCleanupResultSchema = z.object({
  rawDescription: z.string(),
  rawPattern: z.string(),
  cleanedName: z.string(),
  confidence: z.number().min(0).max(1),
  tier: confidenceTierSchema,
  source: z.enum(["memory", "ai", "fallback", "user_override"]),
  categoryId: z.string().nullable(),
  subcategory: z.string().nullable(),
  affectedTransactions: z.number().int().nonnegative().optional(),
  categorization: z.lazy(() => categorizationResultSchema).optional(),
});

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

export const categorizationResultSchema = z.object({
  rawDescription: z.string(),
  rawPattern: z.string(),
  cleanedMerchant: z.string(),
  categoryId: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  tier: confidenceTierSchema,
  source: z.enum(["memory", "ai", "default"]),
  subcategory: z.string().nullable(),
});

export interface CleanupBatchItem {
  id: string;
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
  type?: "expense" | "income";
}

export const cleanupBatchItemSchema = z.object({
  id: z.string().min(1),
  rawDescription: z.string(),
  overrideCleanedName: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  applyToExistingTransactions: z.boolean().optional(),
  type: z.enum(["expense", "income"]).optional(),
});

export const cleanupRequestSchema = z.object({
  rawDescription: z.string().min(1),
  overrideCleanedName: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  applyToExistingTransactions: z.boolean().optional(),
});

export const cleanupBatchRequestSchema = z.object({
  items: z.array(cleanupBatchItemSchema),
  includeCategorization: z.boolean().optional(),
  importSourceId: z.string().nullable().optional(),
});

export interface CategorizeBatchItem {
  id: string;
  rawDescription: string;
  cleanedMerchant?: string;
  type?: "expense" | "income";
}

export const categorizeBatchItemSchema = z.object({
  id: z.string().min(1),
  rawDescription: z.string(),
  cleanedMerchant: z.string().optional(),
  type: z.enum(["income", "expense"]).optional(),
});

export const categorizeRequestSchema = z.object({
  rawDescription: z.string().min(1),
  cleanedMerchant: z.string().min(1),
  importSourceId: z.string().nullable().optional(),
  type: z.enum(["income", "expense"]).optional(),
});

export const categorizeBatchRequestSchema = z.object({
  importSourceId: z.string().nullable().optional(),
  items: z.array(categorizeBatchItemSchema),
});
