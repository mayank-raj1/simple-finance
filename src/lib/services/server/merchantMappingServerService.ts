import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import {
  MerchantMapping,
  MerchantMappingInput,
  merchantMappingInputSchema,
} from "@/lib/types/merchantMapping";
import { getTransactionsServer } from "./transactionServerService";

function getMappingsRef(userId: string) {
  return adminDb().collection("users").doc(userId).collection("merchantMappings");
}

const LOOKUP_CACHE_TTL_MS = 5 * 60 * 1000;
const mappingLookupCache = new Map<string, { value: MerchantMapping | null; expiresAt: number }>();

function getCacheKey(userId: string, rawPattern: string): string {
  return `${userId}:${rawPattern}`;
}

function getCachedLookup(userId: string, rawPattern: string): MerchantMapping | null | undefined {
  const entry = mappingLookupCache.get(getCacheKey(userId, rawPattern));
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    mappingLookupCache.delete(getCacheKey(userId, rawPattern));
    return undefined;
  }
  return entry.value;
}

function setCachedLookup(userId: string, rawPattern: string, value: MerchantMapping | null): void {
  mappingLookupCache.set(getCacheKey(userId, rawPattern), {
    value,
    expiresAt: Date.now() + LOOKUP_CACHE_TTL_MS,
  });
}

function clearUserLookupCache(userId: string): void {
  for (const key of mappingLookupCache.keys()) {
    if (key.startsWith(`${userId}:`)) mappingLookupCache.delete(key);
  }
}

export function normalizeMerchantPattern(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/[^a-z0-9* ]/g, "")
    .trim();
}

function normalizeConfidence(confidence: number): number {
  if (!Number.isFinite(confidence)) return 0;
  return Math.max(0, Math.min(1, confidence));
}

function sourcePriority(source: MerchantMapping["source"]): number {
  switch (source) {
    case "user_override":
      return 4;
    case "ai":
      return 3;
    case "fallback":
      return 2;
    case "memory":
      return 1;
    default:
      return 0;
  }
}

function pickBestMapping(candidates: MerchantMapping[]): MerchantMapping | null {
  if (candidates.length === 0) return null;
  return candidates.slice().sort((a, b) => {
    const priorityDiff = sourcePriority(b.source) - sourcePriority(a.source);
    if (priorityDiff !== 0) return priorityDiff;
    const confidenceDiff = (b.confidence || 0) - (a.confidence || 0);
    if (confidenceDiff !== 0) return confidenceDiff;
    return (b.useCount || 0) - (a.useCount || 0);
  })[0];
}

function getTokenSet(pattern: string): Set<string> {
  return new Set(pattern.split(" ").filter(Boolean));
}

function fuzzyPatternScore(input: string, candidate: string): number {
  if (!input || !candidate) return 0;
  if (input === candidate) return 1;
  if (candidate.includes(input) || input.includes(candidate)) return 0.9;

  const inputTokens = getTokenSet(input);
  const candidateTokens = getTokenSet(candidate);
  if (inputTokens.size === 0 || candidateTokens.size === 0) return 0;

  let overlap = 0;
  for (const token of inputTokens) {
    if (candidateTokens.has(token)) overlap += 1;
  }

  const tokenScore = overlap / Math.max(inputTokens.size, candidateTokens.size);
  const prefixScore =
    input.split(" ")[0] && input.split(" ")[0] === candidate.split(" ")[0] ? 0.2 : 0;

  return Math.min(1, tokenScore + prefixScore);
}

async function getExactMappings(userId: string, rawPattern: string): Promise<MerchantMapping[]> {
  const snapshot = await getMappingsRef(userId).where("rawPattern", "==", rawPattern).get();
  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as MerchantMapping[];
}

export async function listMerchantMappings(
  userId: string,
  maxCount: number = 200
): Promise<MerchantMapping[]> {
  const snapshot = await getMappingsRef(userId).orderBy("lastUsed", "desc").get();
  return snapshot.docs.slice(0, maxCount).map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as MerchantMapping[];
}

export async function getMerchantMappingByPattern(
  userId: string,
  rawPattern: string
): Promise<MerchantMapping | null> {
  const normalizedPattern = normalizeMerchantPattern(rawPattern);
  if (!normalizedPattern) return null;

  const cached = getCachedLookup(userId, normalizedPattern);
  if (cached !== undefined) return cached;

  const exact = pickBestMapping(await getExactMappings(userId, normalizedPattern));
  if (exact) {
    setCachedLookup(userId, normalizedPattern, exact);
    return exact;
  }

  const allMappings = await listMerchantMappings(userId, 300);
  const fuzzyCandidates = allMappings
    .map((mapping) => ({
      mapping,
      score: fuzzyPatternScore(normalizedPattern, normalizeMerchantPattern(mapping.rawPattern)),
    }))
    .filter((candidate) => candidate.score >= 0.65)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const sourceDiff = sourcePriority(b.mapping.source) - sourcePriority(a.mapping.source);
      if (sourceDiff !== 0) return sourceDiff;
      return (b.mapping.useCount || 0) - (a.mapping.useCount || 0);
    });

  const fuzzyMatch = fuzzyCandidates[0]?.mapping || null;
  setCachedLookup(userId, normalizedPattern, fuzzyMatch);
  return fuzzyMatch;
}

export interface MerchantMappingLookup {
  mappings: MerchantMapping[];
  byPattern: Map<string, MerchantMapping[]>;
  byId: Map<string, MerchantMapping>;
}

export type MerchantMappingBatchMutation =
  | {
      type: "markUsed";
      mappingId: string;
    }
  | {
      type: "upsert";
      input: MerchantMappingInput;
    };

export interface MerchantMappingBatchWritePlan {
  updates: Array<{
    mappingId: string;
    incrementUseCount: number;
    updateData?: Omit<MerchantMappingInput, "rawPattern"> & { rawPattern: string };
  }>;
  creates: Array<{
    mappingId: string;
    data: Omit<MerchantMappingInput, "rawPattern"> & {
      rawPattern: string;
      useCount: number;
    };
  }>;
}

export function createMerchantMappingLookup(
  mappings: MerchantMapping[]
): MerchantMappingLookup {
  const byPattern = new Map<string, MerchantMapping[]>();
  const byId = new Map<string, MerchantMapping>();

  for (const mapping of mappings) {
    const normalizedPattern = normalizeMerchantPattern(mapping.rawPattern);
    const existing = byPattern.get(normalizedPattern) || [];
    existing.push({ ...mapping, rawPattern: normalizedPattern });
    byPattern.set(normalizedPattern, existing);
    byId.set(mapping.id, { ...mapping, rawPattern: normalizedPattern });
  }

  return {
    mappings: mappings.map((mapping) => ({
      ...mapping,
      rawPattern: normalizeMerchantPattern(mapping.rawPattern),
    })),
    byPattern,
    byId,
  };
}

export async function loadMerchantMappingLookup(
  userId: string,
  maxCount: number = Number.MAX_SAFE_INTEGER
): Promise<MerchantMappingLookup> {
  const mappings = await listMerchantMappings(userId, maxCount);
  return createMerchantMappingLookup(mappings);
}

export function resolveMerchantMappingFromLookup(
  lookup: MerchantMappingLookup,
  rawPattern: string
): MerchantMapping | null {
  const normalizedPattern = normalizeMerchantPattern(rawPattern);
  if (!normalizedPattern) return null;

  const exact = pickBestMapping(lookup.byPattern.get(normalizedPattern) || []);
  if (exact) {
    return exact;
  }

  const fuzzyCandidates = lookup.mappings
    .map((mapping) => ({
      mapping,
      score: fuzzyPatternScore(normalizedPattern, mapping.rawPattern),
    }))
    .filter((candidate) => candidate.score >= 0.65)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const sourceDiff = sourcePriority(b.mapping.source) - sourcePriority(a.mapping.source);
      if (sourceDiff !== 0) return sourceDiff;
      return (b.mapping.useCount || 0) - (a.mapping.useCount || 0);
    });

  return fuzzyCandidates[0]?.mapping || null;
}

export function buildMerchantMappingBatchWritePlan(
  lookup: MerchantMappingLookup,
  mutations: MerchantMappingBatchMutation[]
): MerchantMappingBatchWritePlan {
  const updates = new Map<
    string,
    {
      mappingId: string;
      incrementUseCount: number;
      updateData?: Omit<MerchantMappingInput, "rawPattern"> & { rawPattern: string };
    }
  >();
  const creates = new Map<
    string,
    {
      mappingId: string;
      data: Omit<MerchantMappingInput, "rawPattern"> & {
        rawPattern: string;
        useCount: number;
      };
    }
  >();
  const localLookup = createMerchantMappingLookup(lookup.mappings);

  for (const mutation of mutations) {
    if (mutation.type === "markUsed") {
      const existingUpdate = updates.get(mutation.mappingId);
      updates.set(mutation.mappingId, {
        mappingId: mutation.mappingId,
        incrementUseCount: (existingUpdate?.incrementUseCount || 0) + 1,
        updateData: existingUpdate?.updateData,
      });
      continue;
    }

    const parsedInput = merchantMappingInputSchema.parse(mutation.input);
    const normalizedPattern = normalizeMerchantPattern(parsedInput.rawPattern);
    if (!normalizedPattern) {
      throw new Error("Merchant pattern cannot be empty.");
    }

    const pendingCreate = creates.get(normalizedPattern);
    if (pendingCreate) {
      creates.set(normalizedPattern, {
        mappingId: pendingCreate.mappingId,
        data: {
          ...pendingCreate.data,
          rawPattern: normalizedPattern,
          cleanedName: parsedInput.cleanedName,
          category: parsedInput.category ?? null,
          subcategory: parsedInput.subcategory ?? null,
          confidence: normalizeConfidence(parsedInput.confidence),
          source: parsedInput.source,
          useCount: pendingCreate.data.useCount + 1,
        },
      });
      continue;
    }

    const existing = pickBestMapping(localLookup.byPattern.get(normalizedPattern) || []);
    if (existing && existing.source === "user_override" && parsedInput.source !== "user_override") {
      const existingUpdate = updates.get(existing.id);
      updates.set(existing.id, {
        mappingId: existing.id,
        incrementUseCount: (existingUpdate?.incrementUseCount || 0) + 1,
        updateData: existingUpdate?.updateData,
      });
      continue;
    }

    if (existing) {
      const existingUpdate = updates.get(existing.id);
      updates.set(existing.id, {
        mappingId: existing.id,
        incrementUseCount: (existingUpdate?.incrementUseCount || 0) + 1,
        updateData: {
          rawPattern: normalizedPattern,
          cleanedName: parsedInput.cleanedName,
          category: parsedInput.category ?? null,
          subcategory: parsedInput.subcategory ?? null,
          confidence: normalizeConfidence(parsedInput.confidence),
          source: parsedInput.source,
        },
      });

      const nextMapping: MerchantMapping = {
        ...existing,
        rawPattern: normalizedPattern,
        cleanedName: parsedInput.cleanedName,
        category: parsedInput.category ?? null,
        subcategory: parsedInput.subcategory ?? null,
        confidence: normalizeConfidence(parsedInput.confidence),
        source: parsedInput.source,
        useCount: (existing.useCount || 0) + 1,
      };
      localLookup.byId.set(existing.id, nextMapping);
      localLookup.byPattern.set(
        normalizedPattern,
        (localLookup.byPattern.get(normalizedPattern) || []).map((mapping) =>
          mapping.id === existing.id ? nextMapping : mapping
        )
      );
      localLookup.mappings = localLookup.mappings.map((mapping) =>
        mapping.id === existing.id ? nextMapping : mapping
      );
      continue;
    }

    const nextMappingId = `pending-${normalizedPattern}-${creates.size}`;
    const nextMapping: MerchantMapping = {
      id: nextMappingId,
      rawPattern: normalizedPattern,
      cleanedName: parsedInput.cleanedName,
      category: parsedInput.category ?? null,
      subcategory: parsedInput.subcategory ?? null,
      confidence: normalizeConfidence(parsedInput.confidence),
      source: parsedInput.source,
      useCount: 1,
      lastUsed: {} as MerchantMapping["lastUsed"],
      createdAt: {} as MerchantMapping["createdAt"],
      updatedAt: {} as MerchantMapping["updatedAt"],
    };
    localLookup.mappings.push(nextMapping);
    localLookup.byId.set(nextMappingId, nextMapping);
    localLookup.byPattern.set(normalizedPattern, [
      ...(localLookup.byPattern.get(normalizedPattern) || []),
      nextMapping,
    ]);
    creates.set(normalizedPattern, {
      mappingId: nextMappingId,
      data: {
        rawPattern: normalizedPattern,
        cleanedName: parsedInput.cleanedName,
        category: parsedInput.category ?? null,
        subcategory: parsedInput.subcategory ?? null,
        confidence: normalizeConfidence(parsedInput.confidence),
        source: parsedInput.source,
        useCount: 1,
      },
    });
  }

  return {
    updates: Array.from(updates.values()),
    creates: Array.from(creates.values()),
  };
}

export async function commitMerchantMappingBatchMutations(
  userId: string,
  lookup: MerchantMappingLookup,
  mutations: MerchantMappingBatchMutation[]
): Promise<void> {
  if (mutations.length === 0) {
    return;
  }

  const plan = buildMerchantMappingBatchWritePlan(lookup, mutations);
  if (plan.updates.length === 0 && plan.creates.length === 0) {
    return;
  }

  const ref = getMappingsRef(userId);
  const db = adminDb();
  const operations = [
    ...plan.updates.map((update) => ({ kind: "update" as const, value: update })),
    ...plan.creates.map((create) => ({ kind: "create" as const, value: create })),
  ];
  const BATCH_SIZE = 400;

  for (let i = 0; i < operations.length; i += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = operations.slice(i, i + BATCH_SIZE);

    for (const operation of chunk) {
      if (operation.kind === "update") {
        const updateRef = ref.doc(operation.value.mappingId);
        const updateData: Record<string, unknown> = {
          useCount: FieldValue.increment(operation.value.incrementUseCount),
          lastUsed: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (operation.value.updateData) {
          updateData.rawPattern = operation.value.updateData.rawPattern;
          updateData.cleanedName = operation.value.updateData.cleanedName;
          updateData.category = operation.value.updateData.category ?? null;
          updateData.subcategory = operation.value.updateData.subcategory ?? null;
          updateData.confidence = operation.value.updateData.confidence;
          updateData.source = operation.value.updateData.source;
        }

        batch.update(updateRef, updateData);
        continue;
      }

      const createRef = operation.value.mappingId.startsWith("pending-")
        ? ref.doc()
        : ref.doc(operation.value.mappingId);
      batch.set(createRef, {
        rawPattern: operation.value.data.rawPattern,
        cleanedName: operation.value.data.cleanedName,
        category: operation.value.data.category ?? null,
        subcategory: operation.value.data.subcategory ?? null,
        confidence: operation.value.data.confidence,
        source: operation.value.data.source,
        useCount: operation.value.data.useCount,
        lastUsed: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();
  }

  clearUserLookupCache(userId);
}

export async function markMerchantMappingUsed(userId: string, mappingId: string): Promise<void> {
  await getMappingsRef(userId).doc(mappingId).update({
    useCount: FieldValue.increment(1),
    lastUsed: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function upsertMerchantMapping(userId: string, input: MerchantMappingInput): Promise<void> {
  const parsedInput = merchantMappingInputSchema.parse(input);
  const normalizedPattern = normalizeMerchantPattern(parsedInput.rawPattern);
  if (!normalizedPattern) {
    throw new Error("Merchant pattern cannot be empty.");
  }

  const existing = pickBestMapping(await getExactMappings(userId, normalizedPattern));
  const confidence = normalizeConfidence(parsedInput.confidence);

  if (existing) {
    if (existing.source === "user_override" && parsedInput.source !== "user_override") {
      await markMerchantMappingUsed(userId, existing.id);
      clearUserLookupCache(userId);
      return;
    }

    await getMappingsRef(userId).doc(existing.id).update({
      cleanedName: parsedInput.cleanedName,
      category: parsedInput.category ?? null,
      subcategory: parsedInput.subcategory ?? null,
      confidence,
      source: parsedInput.source,
      useCount: (existing.useCount || 0) + 1,
      lastUsed: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    clearUserLookupCache(userId);
    return;
  }

  await getMappingsRef(userId).add({
    rawPattern: normalizedPattern,
    cleanedName: parsedInput.cleanedName,
    category: parsedInput.category ?? null,
    subcategory: parsedInput.subcategory ?? null,
    confidence,
    source: parsedInput.source,
    useCount: 1,
    lastUsed: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  clearUserLookupCache(userId);
}

export async function applyMerchantOverrideToTransactions(
  userId: string,
  rawPattern: string,
  cleanedName: string,
  categoryId?: string | null
): Promise<number> {
  const normalizedPattern = normalizeMerchantPattern(rawPattern);
  if (!normalizedPattern) return 0;

  const transactions = await getTransactionsServer(userId, undefined, 5000);
  const matched = transactions.filter((transaction) => {
    const candidate = transaction.rawDescription || transaction.name || "";
    return normalizeMerchantPattern(candidate) === normalizedPattern;
  });

  if (matched.length === 0) return 0;

  const db = adminDb();
  const BATCH_SIZE = 400;
  for (let i = 0; i < matched.length; i += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = matched.slice(i, i + BATCH_SIZE);

    for (const transaction of chunk) {
      const ref = db.collection("users").doc(userId).collection("transactions").doc(transaction.id);
      batch.update(ref, {
        name: cleanedName,
        cleanedMerchant: cleanedName,
        rawDescription: transaction.rawDescription || transaction.name,
        categorizationSource: "manual",
        ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();
  }

  return matched.length;
}
