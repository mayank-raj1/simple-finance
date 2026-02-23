import "server-only";

import { GoogleGenerativeAI } from "@google/generative-ai";
import { Category } from "../types/category";
import { ImportSource } from "../types/income";
import {
  CategorizationResult,
  CategorizeBatchItem,
  CleanupBatchItem,
  ConfidenceTier,
  MerchantCleanupResult,
} from "../types/aiImport";
import {
  applyMerchantOverrideToTransactions,
  getMerchantMappingByPattern,
  markMerchantMappingUsed,
  normalizeMerchantPattern,
  upsertMerchantMapping,
} from "./merchantMappingService";
import { getCategories } from "./categoryService";
import { getImportSource } from "./importSourceService";

interface GeminiCleanupResponse {
  cleanedName: string;
  confidence?: number;
}

interface GeminiCategorizeResponse {
  categoryId?: string | null;
  confidence?: number;
  subcategory?: string | null;
}

let geminiClient: GoogleGenerativeAI | null = null;

function getGeminiClient(): GoogleGenerativeAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }
    geminiClient = new GoogleGenerativeAI(apiKey);
  }
  return geminiClient;
}

function clampConfidence(value: number | undefined, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value as number));
}

export function getConfidenceTier(confidence: number): ConfidenceTier {
  if (confidence >= 0.8) return "green";
  if (confidence >= 0.5) return "yellow";
  return "red";
}

function heuristicallyCleanMerchant(rawDescription: string): string {
  const cleaned = rawDescription
    .replace(/\b\d{4,}\b/g, "")
    .replace(/\b[A-Z]{2}\b/g, "")
    .replace(/\b\d{3}-\d{3}-\d{4}\b/g, "")
    .replace(/[\*#,_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return rawDescription.trim();

  return cleaned
    .toLowerCase()
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function stripCodeFence(value: string): string {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

async function runGeminiPrompt<T>(prompt: string): Promise<T> {
  const model = getGeminiClient().getGenerativeModel({ model: "gemini-1.5-flash" });
  const result = await model.generateContent(prompt);
  const text = stripCodeFence(result.response.text());
  return JSON.parse(text) as T;
}

async function getAvailableCategories(
  userId: string,
  type: "expense" | "income"
): Promise<Category[]> {
  const categories = await getCategories(userId);
  return categories.filter(
    (category) =>
      category.isActive &&
      category.classification === (type === "income" ? "income" : "expense")
  );
}

async function getSourceContext(
  userId: string,
  sourceId?: string | null
): Promise<ImportSource | null> {
  if (!sourceId) return null;
  return getImportSource(userId, sourceId);
}

function buildCategoryContext(
  categories: Category[],
  source: ImportSource | null
): string {
  return categories
    .map((category) => {
      const weight = source?.categoryWeights?.[category.id] || 0;
      const defaultLabel = source?.defaultCategory === category.id ? "default" : "";
      return `${category.id} | ${category.name} | type=${category.type} | weight=${weight} ${defaultLabel}`;
    })
    .join("\n");
}

export async function cleanupMerchant(
  userId: string,
  rawDescription: string,
  options?: {
    overrideCleanedName?: string;
    categoryId?: string | null;
    applyToExistingTransactions?: boolean;
  }
): Promise<MerchantCleanupResult> {
  const rawPattern = normalizeMerchantPattern(rawDescription);
  const fallbackName = heuristicallyCleanMerchant(rawDescription);

  if (options?.overrideCleanedName) {
    const cleanedName = options.overrideCleanedName.trim();
    await upsertMerchantMapping(userId, {
      rawPattern,
      cleanedName,
      category: options.categoryId ?? null,
      subcategory: null,
      confidence: 1,
      source: "user",
    });

    let affectedTransactions = 0;
    if (options.applyToExistingTransactions) {
      affectedTransactions = await applyMerchantOverrideToTransactions(
        userId,
        rawPattern,
        cleanedName,
        options.categoryId
      );
    }

    return {
      rawDescription,
      rawPattern,
      cleanedName,
      confidence: 1,
      tier: "green",
      source: "user",
      categoryId: options.categoryId ?? null,
      subcategory: null,
      affectedTransactions,
    };
  }

  const mapping = await getMerchantMappingByPattern(userId, rawPattern);
  if (mapping) {
    await markMerchantMappingUsed(userId, mapping.id);
    return {
      rawDescription,
      rawPattern,
      cleanedName: mapping.cleanedName,
      confidence: clampConfidence(mapping.confidence, 0.9),
      tier: getConfidenceTier(clampConfidence(mapping.confidence, 0.9)),
      source: "memory",
      categoryId: mapping.category,
      subcategory: mapping.subcategory,
    };
  }

  let cleanedName = fallbackName;
  let confidence = 0.35;
  let source: MerchantCleanupResult["source"] = "fallback";

  if (process.env.GEMINI_API_KEY) {
    try {
      const prompt = `You normalize raw bank transaction descriptions into merchant names.
Return JSON only: {"cleanedName": "...", "confidence": 0.0-1.0}

Input: "${rawDescription}"

Rules:
- Remove store numbers, city/state suffixes, phone numbers, and noise.
- Keep core merchant name only.
- Use title case.
- Confidence should reflect certainty that merchant identity is correct.`;

      const ai = await runGeminiPrompt<GeminiCleanupResponse>(prompt);
      if (ai.cleanedName?.trim()) {
        cleanedName = ai.cleanedName.trim();
        confidence = clampConfidence(ai.confidence, 0.7);
        source = "ai";
      }
    } catch {
      // Keep fallback values.
    }
  }

  await upsertMerchantMapping(userId, {
    rawPattern,
    cleanedName,
    category: null,
    subcategory: null,
    confidence,
    source,
  });

  return {
    rawDescription,
    rawPattern,
    cleanedName,
    confidence,
    tier: getConfidenceTier(confidence),
    source,
    categoryId: null,
    subcategory: null,
  };
}

export async function categorizeMerchant(
  userId: string,
  input: {
    rawDescription: string;
    cleanedMerchant: string;
    importSourceId?: string | null;
    type?: "expense" | "income";
  }
): Promise<CategorizationResult> {
  const type = input.type || "expense";
  const rawPattern = normalizeMerchantPattern(input.rawDescription || input.cleanedMerchant);
  const mapping = await getMerchantMappingByPattern(userId, rawPattern);

  if (mapping?.category) {
    const confidence = clampConfidence(mapping.confidence, 0.92);
    await markMerchantMappingUsed(userId, mapping.id);
    return {
      rawDescription: input.rawDescription,
      rawPattern,
      cleanedMerchant: mapping.cleanedName || input.cleanedMerchant,
      categoryId: mapping.category,
      confidence,
      tier: getConfidenceTier(confidence),
      source: "memory",
      subcategory: mapping.subcategory,
    };
  }

  const categories = await getAvailableCategories(userId, type);
  const sourceContext = await getSourceContext(userId, input.importSourceId);
  const validCategoryIds = new Set(categories.map((category) => category.id));

  let categoryId: string | null = null;
  let confidence = 0.3;
  let source: CategorizationResult["source"] = "default";
  let subcategory: string | null = null;

  if (process.env.GEMINI_API_KEY && categories.length > 0) {
    try {
      const prompt = `You classify financial transactions into one category.
Return JSON only: {"categoryId":"...|null","confidence":0.0-1.0,"subcategory":"...|null"}

Transaction cleaned merchant: "${input.cleanedMerchant}"
Transaction raw description: "${input.rawDescription}"
Transaction type: ${type}

Available categories (id | name | type | source weight):
${buildCategoryContext(categories, sourceContext)}

Guidelines:
- Prefer categories with higher weight when multiple matches are plausible.
- If uncertain, return null category with low confidence.
- Never invent category ids.`;

      const ai = await runGeminiPrompt<GeminiCategorizeResponse>(prompt);
      const proposedId = ai.categoryId || null;
      if (proposedId && validCategoryIds.has(proposedId)) {
        categoryId = proposedId;
      }
      confidence = clampConfidence(ai.confidence, categoryId ? 0.7 : 0.35);
      subcategory = ai.subcategory || null;
      source = "ai";
    } catch {
      // Keep fallback behavior below.
    }
  }

  if (!categoryId && sourceContext?.defaultCategory && validCategoryIds.has(sourceContext.defaultCategory)) {
    categoryId = sourceContext.defaultCategory;
    confidence = Math.max(confidence, 0.35);
    source = "default";
  }

  await upsertMerchantMapping(userId, {
    rawPattern,
    cleanedName: input.cleanedMerchant,
    category: categoryId,
    subcategory,
    confidence,
    source: source === "ai" ? "ai" : "fallback",
  });

  return {
    rawDescription: input.rawDescription,
    rawPattern,
    cleanedMerchant: input.cleanedMerchant,
    categoryId,
    confidence,
    tier: getConfidenceTier(confidence),
    source,
    subcategory,
  };
}

export async function cleanupMerchantBatch(
  userId: string,
  items: CleanupBatchItem[]
): Promise<Record<string, MerchantCleanupResult>> {
  const results: Record<string, MerchantCleanupResult> = {};

  for (const item of items) {
    results[item.id] = await cleanupMerchant(userId, item.rawDescription, {
      overrideCleanedName: item.overrideCleanedName,
      categoryId: item.categoryId,
      applyToExistingTransactions: item.applyToExistingTransactions,
    });
  }

  return results;
}

export async function categorizeMerchantBatch(
  userId: string,
  items: CategorizeBatchItem[],
  importSourceId?: string | null
): Promise<Record<string, CategorizationResult>> {
  const results: Record<string, CategorizationResult> = {};

  for (const item of items) {
    results[item.id] = await categorizeMerchant(userId, {
      rawDescription: item.rawDescription,
      cleanedMerchant: item.cleanedMerchant || item.rawDescription,
      importSourceId,
      type: item.type,
    });
  }

  return results;
}
