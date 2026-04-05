import "server-only";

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
  commitMerchantMappingBatchMutations,
  getMerchantMappingByPattern,
  loadMerchantMappingLookup,
  listMerchantMappings,
  markMerchantMappingUsed,
  MerchantMappingBatchMutation,
  MerchantMappingLookup,
  normalizeMerchantPattern,
  resolveMerchantMappingFromLookup,
  upsertMerchantMapping,
} from "./server/merchantMappingServerService";
import { getCategoriesServer } from "./server/categoryServerService";
import { getImportSourceServer } from "./server/importSourceServerService";
import { getTransactionsServer } from "./server/transactionServerService";
import { generateStructuredObject } from "./aiConfig";

const geminiCleanupResponseSchema = z.object({
  cleanedName: z.string().trim().min(1),
  confidence: z.number().min(0).max(1).optional(),
});

const geminiCategorizeResponseSchema = z.object({
  categoryId: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).optional(),
  subcategory: z.string().nullable().optional(),
});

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

const AI_BATCH_CHUNK_SIZE = 50;
const AI_BATCH_CONCURRENCY = 3;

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

function truncateForPrompt(value: string, maxLength: number = 200): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}…`;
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
  try {
    const transactions = await getTransactionsServer(userId, { type }, 50);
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
  } catch (error) {
    console.warn("Failed to load recent categorization context", {
      userId,
      type,
      error,
    });
    return `No recent ${type} categorization history.`;
  }
}

async function getAvailableCategories(
  userId: string,
  type: "expense" | "income"
): Promise<Category[]> {
  const categories = await getCategoriesServer(userId);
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
  return getImportSourceServer(userId, sourceId);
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

function buildMerchantConsistencyContextFromLookup(
  lookup: MerchantMappingLookup
): string {
  if (lookup.mappings.length === 0) return "No prior merchant mappings.";

  return lookup.mappings
    .slice(0, 25)
    .map((mapping) => `${mapping.rawPattern} -> ${mapping.cleanedName}`)
    .join("\n");
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) {
    return [];
  }

  const safeConcurrency = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  await Promise.all(
    Array.from({ length: safeConcurrency }, async () => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= items.length) {
          return;
        }

        results[currentIndex] = await worker(items[currentIndex], currentIndex);
      }
    })
  );

  return results;
}

interface CategorizeBatchContext {
  categories: Category[];
  sourceContext: ImportSource | null;
  recentContext: string;
  validCategoryIds: Set<string>;
}

async function loadCategorizeBatchContext(
  userId: string,
  type: "expense" | "income",
  importSourceId?: string | null
): Promise<CategorizeBatchContext> {
  const [categories, sourceContext, recentContext] = await Promise.all([
    getAvailableCategories(userId, type).catch((error) => {
      console.warn("Failed to load categories for batch categorization", {
        userId,
        type,
        error,
      });
      return [] as Category[];
    }),
    getSourceContext(userId, importSourceId).catch((error) => {
      console.warn("Failed to load import source context for batch categorization", {
        userId,
        importSourceId,
        error,
      });
      return null;
    }),
    getRecentCategorizationContext(userId, type),
  ]);

  return {
    categories,
    sourceContext,
    recentContext,
    validCategoryIds: new Set(categories.map((category) => category.id)),
  };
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
- If the merchant is unclear from abbreviations or bank memo formatting, you may use Google Search grounding to identify the most likely merchant.
- When using Google Search grounding, only send a minimal, sanitized candidate merchant/payee name string (for example, "Starbucks" or "Walmart") derived from the input.
- Do NOT send any transaction amounts, dates, times, locations, transaction memos, notes, descriptions beyond the candidate merchant name, card or account numbers, bank routing numbers, emails, phone numbers, physical addresses, user names, or any other user-specific or sensitive information to Google Search.
- Even if such sensitive information appears in the raw description or in the consistency context, you must exclude it from anything you send to Google Search; use only the cleaned merchant/payee name string.
- Confidence should reflect certainty that merchant identity is correct.`;

      const ai = await generateStructuredObject({
        prompt,
        schema: geminiCleanupResponseSchema,
        useGoogleSearchGrounding: true,
      });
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
- Use Google Search grounding when needed to identify the merchant's business type before choosing a category.
- If uncertain, return null category with low confidence.
- Never invent category ids.`;

      const ai = await generateStructuredObject({
        prompt,
        schema: geminiCategorizeResponseSchema,
        useGoogleSearchGrounding: true,
      });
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
  items: CleanupBatchItem[],
  options?: {
    includeCategorization?: boolean;
    importSourceId?: string | null;
  }
): Promise<Record<string, MerchantCleanupResult>> {
  const results: Record<string, MerchantCleanupResult> = {};
  const mappingLookup = await loadMerchantMappingLookup(userId);
  const mappingMutations: MerchantMappingBatchMutation[] = [];
  const groupedByPattern = new Map<
    string,
    {
      rawPattern: string;
      representative: CleanupBatchItem & { rawPattern: string };
      items: CleanupBatchItem[];
    }
  >();

  function fanOutGroupResult(
    group: {
      rawPattern: string;
      representative: CleanupBatchItem & { rawPattern: string };
      items: CleanupBatchItem[];
    },
    baseResult: MerchantCleanupResult
  ): void {
    for (const item of group.items) {
      results[item.id] = {
        ...baseResult,
        rawDescription: item.rawDescription,
        rawPattern: group.rawPattern,
        categoryId: baseResult.categoryId ?? item.categoryId ?? null,
      };
    }
  }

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

    const existingGroup = groupedByPattern.get(rawPattern);
    if (existingGroup) {
      existingGroup.items.push(item);
      continue;
    }

    groupedByPattern.set(rawPattern, {
      rawPattern,
      representative: {
        ...item,
        rawPattern,
      },
      items: [item],
    });
  }

  const unresolvedGroups: Array<{
    rawPattern: string;
    representative: CleanupBatchItem & { rawPattern: string };
    items: CleanupBatchItem[];
  }> = [];

  for (const group of groupedByPattern.values()) {
    const mapping = resolveMerchantMappingFromLookup(mappingLookup, group.rawPattern);
    if (mapping) {
      const confidence = clampConfidence(mapping.confidence, 0.9);
      mappingMutations.push({ type: "markUsed", mappingId: mapping.id });
      fanOutGroupResult(group, {
        rawDescription: group.representative.rawDescription,
        rawPattern: group.rawPattern,
        cleanedName: mapping.cleanedName,
        confidence,
        tier: getConfidenceTier(confidence),
        source: "memory",
        categoryId: mapping.category,
        subcategory: mapping.subcategory,
      });
      continue;
    }
    unresolvedGroups.push(group);
  }

  const consistencyContext = process.env.GEMINI_API_KEY
    ? buildMerchantConsistencyContextFromLookup(mappingLookup)
    : "No prior merchant mappings.";

  const cleanupChunks: Array<
    Array<{
      rawPattern: string;
      representative: CleanupBatchItem & { rawPattern: string };
      items: CleanupBatchItem[];
    }>
  > = [];
  for (let i = 0; i < unresolvedGroups.length; i += AI_BATCH_CHUNK_SIZE) {
    cleanupChunks.push(unresolvedGroups.slice(i, i + AI_BATCH_CHUNK_SIZE));
  }

  const cleanupChunkResults = await mapWithConcurrency(
    cleanupChunks,
    AI_BATCH_CONCURRENCY,
    async (groupChunk) => {
      const chunkResults = await runCleanupBatchChunk(
        groupChunk.map((group) => group.representative),
        consistencyContext
      );
      return { groupChunk, chunkResults };
    }
  );

  for (const { groupChunk, chunkResults } of cleanupChunkResults) {
    for (const group of groupChunk) {
      const representativeResult = chunkResults[group.representative.id];
      if (!representativeResult) continue;

      mappingMutations.push({
        type: "upsert",
        input: {
          rawPattern: group.rawPattern,
          cleanedName: representativeResult.cleanedName,
          category: representativeResult.categoryId ?? null,
          subcategory: representativeResult.subcategory,
          confidence: representativeResult.confidence,
          source: representativeResult.source,
        },
      });
      fanOutGroupResult(group, representativeResult);
    }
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

  if (options?.includeCategorization) {
    const pendingCategorization = items.reduce<CategorizeBatchItem[]>((acc, item) => {
      const cleanupResult = results[item.id];
      if (!cleanupResult || cleanupResult.categoryId) return acc;

      acc.push({
        id: item.id,
        rawDescription: item.rawDescription,
        cleanedMerchant: cleanupResult.cleanedName || item.rawDescription,
        type: item.type,
      });
      return acc;
    }, []);

    if (pendingCategorization.length > 0) {
      try {
        const categorizationResults = await categorizeMerchantBatchInternal(
          userId,
          pendingCategorization,
          options.importSourceId,
          {
            mappingLookup,
            mutations: mappingMutations,
          }
        );

        for (const [id, categorization] of Object.entries(categorizationResults)) {
          const current = results[id];
          if (!current) continue;

          results[id] = {
            ...current,
            categoryId: categorization.categoryId ?? current.categoryId,
            subcategory: categorization.subcategory ?? current.subcategory,
            categorization,
          };
        }
      } catch (error) {
        console.error(
          "Batch cleanup categorization merge failed; continuing with cleanup-only results",
          {
            userId,
            importSourceId: options.importSourceId,
            pendingCount: pendingCategorization.length,
            error,
          }
        );
      }
    }
  }

  await commitMerchantMappingBatchMutations(userId, mappingLookup, mappingMutations);

  return results;
}

async function runCleanupBatchChunk(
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
- If a raw descriptor is ambiguous, use Google Search grounding to identify the merchant and return the canonical merchant name.
- If uncertain, return a best-effort cleanedName with low confidence.`;

      const parsed = await generateStructuredObject({
        prompt,
        schema: geminiBatchCleanupResponseSchema,
        useGoogleSearchGrounding: true,
      });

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
  items: CategorizeBatchItem[],
  type: "expense" | "income",
  context: CategorizeBatchContext
): Promise<Record<string, CategorizationResult>> {
  const results: Record<string, CategorizationResult> = {};

  let aiById = new Map<string, { categoryId: string | null; confidence: number; subcategory: string | null }>();

  if (process.env.GEMINI_API_KEY && context.categories.length > 0) {
    try {
      const prompt = `You classify financial transactions into one category.
Return JSON only:
{"results":[{"id":"...","categoryId":"...|null","confidence":0.0-1.0,"subcategory":"...|null"}]}

Transaction type for all rows: ${type}

Available categories (id | name | type | source weight):
${buildCategoryContext(context.categories, context.sourceContext)}

Recent categorization history (merchant -> category):
${context.recentContext}

Transactions:
${items
  .map(
    (item) =>
      `- id=${item.id} cleaned="${truncateForPrompt(item.cleanedMerchant || item.rawDescription)}" raw="${truncateForPrompt(item.rawDescription)}"`
  )
  .join("\n")}

Rules:
- Return one result for each input id.
- Use Google Search grounding when needed to determine the merchant's real-world business type before selecting a category.
- Never invent category ids.
- Use null category with low confidence if uncertain.`;

      const parsed = await generateStructuredObject({
        prompt,
        schema: geminiBatchCategorizeResponseSchema,
        useGoogleSearchGrounding: true,
      });
      aiById = new Map(
        parsed.results.map((result) => [
          result.id,
          {
            categoryId:
              result.categoryId && context.validCategoryIds.has(result.categoryId)
                ? result.categoryId
                : null,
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

    if (
      !categoryId &&
      context.sourceContext?.defaultCategory &&
      context.validCategoryIds.has(context.sourceContext.defaultCategory)
    ) {
      categoryId = context.sourceContext.defaultCategory;
      confidence = Math.max(confidence, 0.35);
      source = "default";
    }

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

async function categorizeMerchantBatchInternal(
  userId: string,
  items: CategorizeBatchItem[],
  importSourceId?: string | null,
  options?: {
    mappingLookup?: MerchantMappingLookup;
    mutations?: MerchantMappingBatchMutation[];
  }
): Promise<Record<string, CategorizationResult>> {
  const results: Record<string, CategorizationResult> = {};
  const mappingLookup = options?.mappingLookup ?? (await loadMerchantMappingLookup(userId));
  const mappingMutations = options?.mutations ?? [];
  const batchableByType: Record<"expense" | "income", CategorizeBatchItem[]> = {
    expense: [],
    income: [],
  };

  for (const item of items) {
    const rawPattern = normalizeMerchantPattern(item.rawDescription || item.cleanedMerchant || "");
    const mapping = resolveMerchantMappingFromLookup(mappingLookup, rawPattern);
    if (mapping?.category) {
      const confidence = clampConfidence(mapping.confidence, 0.92);
      mappingMutations.push({ type: "markUsed", mappingId: mapping.id });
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
    if (pending.length === 0) {
      continue;
    }

    const context = await loadCategorizeBatchContext(userId, type, importSourceId);
    const chunks: CategorizeBatchItem[][] = [];
    for (let i = 0; i < pending.length; i += AI_BATCH_CHUNK_SIZE) {
      chunks.push(pending.slice(i, i + AI_BATCH_CHUNK_SIZE));
    }

    const chunkResults = await mapWithConcurrency(
      chunks,
      AI_BATCH_CONCURRENCY,
      async (chunk) => runCategorizeBatchChunk(chunk, type, context)
    );

    for (const chunkResult of chunkResults) {
      for (const [id, result] of Object.entries(chunkResult)) {
        results[id] = result;
        mappingMutations.push({
          type: "upsert",
          input: {
            rawPattern: result.rawPattern,
            cleanedName: result.cleanedMerchant,
            category: result.categoryId,
            subcategory: result.subcategory,
            confidence: result.confidence,
            source: result.source === "ai" ? "ai" : "fallback",
          },
        });
      }
    }
  }

  if (!options?.mutations) {
    await commitMerchantMappingBatchMutations(userId, mappingLookup, mappingMutations);
  }

  return results;
}

export async function categorizeMerchantBatch(
  userId: string,
  items: CategorizeBatchItem[],
  importSourceId?: string | null
): Promise<Record<string, CategorizationResult>> {
  return categorizeMerchantBatchInternal(userId, items, importSourceId);
}
