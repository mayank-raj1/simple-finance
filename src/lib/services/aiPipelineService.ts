import "server-only";

import { GoogleGenerativeAI } from "@google/generative-ai";
import {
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

interface GeminiCleanupResponse {
  cleanedName: string;
  confidence?: number;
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
    const confidence = clampConfidence(mapping.confidence, 0.9);
    await markMerchantMappingUsed(userId, mapping.id);
    return {
      rawDescription,
      rawPattern,
      cleanedName: mapping.cleanedName,
      confidence,
      tier: getConfidenceTier(confidence),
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
      // Graceful fallback to heuristic output.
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
