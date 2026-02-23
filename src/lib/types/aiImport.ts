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

export interface CleanupBatchItem {
  id: string;
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
}

export const cleanupBatchItemSchema = z.object({
  id: z.string().min(1),
  rawDescription: z.string(),
  overrideCleanedName: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  applyToExistingTransactions: z.boolean().optional(),
});

export const cleanupRequestSchema = z.object({
  userId: z.string().min(1),
  rawDescription: z.string().min(1),
  overrideCleanedName: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  applyToExistingTransactions: z.boolean().optional(),
});

export const cleanupBatchRequestSchema = z.object({
  userId: z.string().min(1),
  items: z.array(cleanupBatchItemSchema),
});

export interface CategorizeBatchItem {
  id: string;
  rawDescription: string;
  cleanedMerchant?: string;
  type?: "expense" | "income";
}
