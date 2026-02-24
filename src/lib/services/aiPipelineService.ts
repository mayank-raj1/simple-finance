import "server-only";

import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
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
  listMerchantMappings,
  markMerchantMappingUsed,
  normalizeMerchantPattern,
  upsertMerchantMapping,
} from "./merchantMappingService";
import { getCategories } from "./categoryService";
import { getImportSource } from "./importSourceService";
import { getTransactions } from "./transactionService";

interface GeminiCleanupResponse {
  cleanedName: string;
  confidence?: number;
}

interface GeminiCategorizeResponse {
  categoryId?: string | null;
  confidence?: number;
  subcategory?: string | null;
}

const geminiBatchCleanupResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      cleanedName: z.string().optional(),
      confidence: z.number().min(0).max(1).optional(),
    })
  ),
});

const geminiBatchCategorizeResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      categoryId: z.string().nullable().optional(),
      confidence: z.number().min(0).max(1).optional(),
      subcategory: z.string().nullable().optional(),
    })
  ),
});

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function truncateForPrompt(value: string, maxLength: number = 200): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}…`;
}

async function runGeminiPrompt<T>(prompt: string): Promise<T> {
  const model = getGeminiClient().getGenerativeModel({ model: "gemini-1.5-flash" });
  const result = await model.generateContent(prompt);
  const text = stripCodeFence(result.response.text());
  return JSON.parse(text) as T;
}

async function runGeminiPromptWithRetry<T>(prompt: string, attempts: number = 3): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await runGeminiPrompt<T>(prompt);
    } catch (error) {
      lastError = error;
      if (attempt >= attempts) break;
      await sleep(200 * 2 ** (attempt - 1));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Gemini request failed.");
}

async function getMerchantConsistencyContext(userId: string): Promise<string> {
  const mappings = await listMerchantMappings(userId, 25);
  if (mappings.length === 0) return "No prior merchant mappings.";

  return mappings
    .slice(0, 25)
    .map((mapping) => `${mapping.rawPattern} -> ${mapping.cleanedName}`)
    .join("\n");
}

async function getRecentCategorizationContext(userId: string, type: "expense" | "income"): Promise<string> {
  const transactions = await getTransactions(userId, { type }, 50);
  const filtered = transactions
    .filter((transaction) => Boolean(transaction.categoryId))
    .slice(0, 50);

  if (filtered.length === 0) {
    return `No recent ${type} categorization history.`;
  }

  return filtered
    .map(
      (transaction) =>
        `${transaction.cleanedMerchant || transaction.name} -> ${transaction.categoryId}`
    )
    .join("\n");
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
      return `${category.id} | ${category.name} | type=${category.type} | weight=${weight.toFixed(3)} ${defaultLabel}`;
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
      source: "user_override",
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
      source: "user_override",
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
      const consistencyContext = await getMerchantConsistencyContext(userId);
      const prompt = `You normalize raw bank transaction descriptions into merchant names.
Return JSON only: {"cleanedName": "...", "confidence": 0.0-1.0}

Input: "${truncateForPrompt(rawDescription)}"

Previously cleaned merchants (for consistency):
${consistencyContext}

Rules:
- Remove store numbers, city/state suffixes, phone numbers, and noise.
- Keep core merchant name only.
- Use title case.
- Confidence should reflect certainty that merchant identity is correct.`;

      const ai = await runGeminiPromptWithRetry<GeminiCleanupResponse>(prompt);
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
  const recentContext = await getRecentCategorizationContext(userId, type);
  const validCategoryIds = new Set(categories.map((category) => category.id));

  let categoryId: string | null = null;
  let confidence = 0.3;
  let source: CategorizationResult["source"] = "default";
  let subcategory: string | null = null;

  if (process.env.GEMINI_API_KEY && categories.length > 0) {
    try {
      const prompt = `You classify financial transactions into one category.
Return JSON only: {"categoryId":"...|null","confidence":0.0-1.0,"subcategory":"...|null"}

Transaction cleaned merchant: "${truncateForPrompt(input.cleanedMerchant)}"
Transaction raw description: "${truncateForPrompt(input.rawDescription)}"
Transaction type: ${type}

Available categories (id | name | type | source weight):
${buildCategoryContext(categories, sourceContext)}

Recent categorization history (merchant -> category):
${recentContext}

Guidelines:
- Prefer categories with higher weight when multiple matches are plausible.
- If uncertain, return null category with low confidence.
- Never invent category ids.`;

      const ai = await runGeminiPromptWithRetry<GeminiCategorizeResponse>(prompt);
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
  const dedupedByPattern = new Map<string, CleanupBatchItem>();

  for (const item of items) {
    const rawPattern = normalizeMerchantPattern(item.rawDescription);
    if (!rawPattern) {
      results[item.id] = {
        rawDescription: item.rawDescription,
        rawPattern: "",
        cleanedName: item.rawDescription.trim(),
        confidence: 0,
        tier: "red",
        source: "fallback",
        categoryId: item.categoryId ?? null,
        subcategory: null,
      };
      continue;
    }

    if (item.overrideCleanedName) {
      results[item.id] = await cleanupMerchant(userId, item.rawDescription, {
        overrideCleanedName: item.overrideCleanedName,
        categoryId: item.categoryId,
        applyToExistingTransactions: item.applyToExistingTransactions,
      });
      continue;
    }

    if (!dedupedByPattern.has(rawPattern)) {
      dedupedByPattern.set(rawPattern, item);
    }
  }

  const unresolved: Array<CleanupBatchItem & { rawPattern: string }> = [];
  for (const item of dedupedByPattern.values()) {
    const rawPattern = normalizeMerchantPattern(item.rawDescription);
    const mapping = await getMerchantMappingByPattern(userId, rawPattern);
    if (mapping) {
      const confidence = clampConfidence(mapping.confidence, 0.9);
      await markMerchantMappingUsed(userId, mapping.id);
      results[item.id] = {
        rawDescription: item.rawDescription,
        rawPattern,
        cleanedName: mapping.cleanedName,
        confidence,
        tier: getConfidenceTier(confidence),
        source: "memory",
        categoryId: mapping.category,
        subcategory: mapping.subcategory,
      };
      continue;
    }
    unresolved.push({ ...item, rawPattern });
  }

  const consistencyContext = process.env.GEMINI_API_KEY
    ? await getMerchantConsistencyContext(userId)
    : "No prior merchant mappings.";

  for (let i = 0; i < unresolved.length; i += 50) {
    const chunk = unresolved.slice(i, i + 50);
    const chunkResults = await runCleanupBatchChunk(userId, chunk, consistencyContext);
    Object.assign(results, chunkResults);
  }

  for (const item of items) {
    if (results[item.id]) continue;
    const rawPattern = normalizeMerchantPattern(item.rawDescription);
    results[item.id] = {
      rawDescription: item.rawDescription,
      rawPattern,
      cleanedName: heuristicallyCleanMerchant(item.rawDescription),
      confidence: 0.35,
      tier: "red",
      source: "fallback",
      categoryId: item.categoryId ?? null,
      subcategory: null,
    };
  }

  return results;
}

async function runCleanupBatchChunk(
  userId: string,
  chunk: Array<CleanupBatchItem & { rawPattern: string }>,
  consistencyContext: string
): Promise<Record<string, MerchantCleanupResult>> {
  const results: Record<string, MerchantCleanupResult> = {};
  if (chunk.length === 0) return results;

  let aiById = new Map<string, { cleanedName: string; confidence: number }>();

  if (process.env.GEMINI_API_KEY) {
    try {
      const prompt = `You normalize raw bank transaction descriptions into merchant names.
Return JSON only:
{"results":[{"id":"...", "cleanedName":"...", "confidence":0.0-1.0}]}

Previously cleaned merchants (for consistency):
${consistencyContext}

Transactions:
${chunk
  .map((item) => `- id=${item.id} raw="${truncateForPrompt(item.rawDescription)}"`)
  .join("\n")}

Rules:
- Return one result for each input id, in any order.
- Use title case cleaned merchant names.
- Remove store numbers, city/state suffixes, phone numbers, and noise.
- If uncertain, return a best-effort cleanedName with low confidence.`;

      const parsed = geminiBatchCleanupResponseSchema.parse(
        await runGeminiPromptWithRetry<unknown>(prompt)
      );

      aiById = new Map(
        parsed.results
          .filter((item) => item.id && item.cleanedName?.trim())
          .map((item) => [
            item.id,
            {
              cleanedName: item.cleanedName!.trim(),
              confidence: clampConfidence(item.confidence, 0.7),
            },
          ])
      );
    } catch {
      // Graceful fallback for all items in this chunk.
    }
  }

  for (const item of chunk) {
    const ai = aiById.get(item.id);
    const cleanedName = ai?.cleanedName || heuristicallyCleanMerchant(item.rawDescription);
    const confidence = ai?.confidence ?? 0.35;
    const source: MerchantCleanupResult["source"] = ai ? "ai" : "fallback";

    await upsertMerchantMapping(userId, {
      rawPattern: item.rawPattern,
      cleanedName,
      category: item.categoryId ?? null,
      subcategory: null,
      confidence,
      source,
    });

    results[item.id] = {
      rawDescription: item.rawDescription,
      rawPattern: item.rawPattern,
      cleanedName,
      confidence,
      tier: getConfidenceTier(confidence),
      source,
      categoryId: item.categoryId ?? null,
      subcategory: null,
    };
  }

  return results;
}

async function runCategorizeBatchChunk(
  userId: string,
  items: CategorizeBatchItem[],
  type: "expense" | "income",
  importSourceId?: string | null
): Promise<Record<string, CategorizationResult>> {
  const results: Record<string, CategorizationResult> = {};
  const categories = await getAvailableCategories(userId, type);
  const sourceContext = await getSourceContext(userId, importSourceId);
  const recentContext = await getRecentCategorizationContext(userId, type);
  const validCategoryIds = new Set(categories.map((category) => category.id));

  let aiById = new Map<
    string,
    { categoryId: string | null; confidence: number; subcategory: string | null }
  >();

  if (process.env.GEMINI_API_KEY && categories.length > 0) {
    try {
      const prompt = `You classify financial transactions into one category.
Return JSON only:
{"results":[{"id":"...","categoryId":"...|null","confidence":0.0-1.0,"subcategory":"...|null"}]}

Transaction type for all rows: ${type}

Available categories (id | name | type | source weight):
${buildCategoryContext(categories, sourceContext)}

Recent categorization history (merchant -> category):
${recentContext}

Transactions:
${items
  .map(
    (item) =>
      `- id=${item.id} cleaned="${truncateForPrompt(item.cleanedMerchant || item.rawDescription)}" raw="${truncateForPrompt(item.rawDescription)}"`
  )
  .join("\n")}

Rules:
- Return one result for each input id.
- Never invent category ids.
- Use null category with low confidence if uncertain.`;

      const parsed = geminiBatchCategorizeResponseSchema.parse(
        await runGeminiPromptWithRetry<unknown>(prompt)
      );
      aiById = new Map(
        parsed.results.map((result) => [
          result.id,
          {
            categoryId:
              result.categoryId && validCategoryIds.has(result.categoryId) ? result.categoryId : null,
            confidence: clampConfidence(result.confidence, result.categoryId ? 0.7 : 0.35),
            subcategory: result.subcategory ?? null,
          },
        ])
      );
    } catch {
      // Graceful fallback below.
    }
  }

  for (const item of items) {
    const rawPattern = normalizeMerchantPattern(item.rawDescription || item.cleanedMerchant || "");
    const cleanedMerchant = item.cleanedMerchant || item.rawDescription;
    const ai = aiById.get(item.id);
    let categoryId = ai?.categoryId ?? null;
    let confidence = ai?.confidence ?? 0.3;
    const subcategory = ai?.subcategory ?? null;
    let source: CategorizationResult["source"] = ai ? "ai" : "default";

    if (!categoryId && sourceContext?.defaultCategory && validCategoryIds.has(sourceContext.defaultCategory)) {
      categoryId = sourceContext.defaultCategory;
      confidence = Math.max(confidence, 0.35);
      source = "default";
    }

    await upsertMerchantMapping(userId, {
      rawPattern,
      cleanedName: cleanedMerchant,
      category: categoryId,
      subcategory,
      confidence,
      source: source === "ai" ? "ai" : "fallback",
    });

    results[item.id] = {
      rawDescription: item.rawDescription,
      rawPattern,
      cleanedMerchant,
      categoryId,
      confidence,
      tier: getConfidenceTier(confidence),
      source,
      subcategory,
    };
  }

  return results;
}

export async function categorizeMerchantBatch(
  userId: string,
  items: CategorizeBatchItem[],
  importSourceId?: string | null
): Promise<Record<string, CategorizationResult>> {
  const results: Record<string, CategorizationResult> = {};
  const batchableByType: Record<"expense" | "income", CategorizeBatchItem[]> = {
    expense: [],
    income: [],
  };

  for (const item of items) {
    const rawPattern = normalizeMerchantPattern(item.rawDescription || item.cleanedMerchant || "");
    const mapping = await getMerchantMappingByPattern(userId, rawPattern);
    if (mapping?.category) {
      const confidence = clampConfidence(mapping.confidence, 0.92);
      await markMerchantMappingUsed(userId, mapping.id);
      results[item.id] = {
        rawDescription: item.rawDescription,
        rawPattern,
        cleanedMerchant: mapping.cleanedName || item.cleanedMerchant || item.rawDescription,
        categoryId: mapping.category,
        confidence,
        tier: getConfidenceTier(confidence),
        source: "memory",
        subcategory: mapping.subcategory,
      };
      continue;
    }

    const type = item.type || "expense";
    batchableByType[type].push(item);
  }

  for (const type of ["expense", "income"] as const) {
    const pending = batchableByType[type];
    for (let i = 0; i < pending.length; i += 50) {
      const chunk = pending.slice(i, i + 50);
      Object.assign(results, await runCategorizeBatchChunk(userId, chunk, type, importSourceId));
    }
  }

  return results;
}
