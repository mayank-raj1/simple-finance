import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import {
  MerchantMapping,
  MerchantMappingInput,
  merchantMappingInputSchema,
} from "../types/merchantMapping";
import { getTransactions } from "./transactionService";

function getMappingsRef(userId: string) {
  return collection(getDb(), "users", userId, "merchantMappings");
}

const LOOKUP_CACHE_TTL_MS = 5 * 60 * 1000;
const mappingLookupCache = new Map<string, { value: MerchantMapping | null; expiresAt: number }>();

function getCacheKey(userId: string, rawPattern: string): string {
  return `${userId}:${rawPattern}`;
}

function getCachedLookup(userId: string, rawPattern: string): MerchantMapping | null | undefined {
  const key = getCacheKey(userId, rawPattern);
  const entry = mappingLookupCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    mappingLookupCache.delete(key);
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
    if (key.startsWith(`${userId}:`)) {
      mappingLookupCache.delete(key);
    }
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
  const q = query(getMappingsRef(userId), where("rawPattern", "==", rawPattern));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as MerchantMapping[];
}

export async function listMerchantMappings(
  userId: string,
  maxCount: number = 200
): Promise<MerchantMapping[]> {
  const q = query(getMappingsRef(userId), orderBy("lastUsed", "desc"));
  const snapshot = await getDocs(q);
  return (snapshot.docs
    .slice(0, maxCount)
    .map((snapshotDoc) => ({ id: snapshotDoc.id, ...snapshotDoc.data() })) as MerchantMapping[]);
}

export async function getMerchantMappingByPattern(
  userId: string,
  rawPattern: string
): Promise<MerchantMapping | null> {
  const normalizedPattern = normalizeMerchantPattern(rawPattern);
  if (!normalizedPattern) return null;

  const cached = getCachedLookup(userId, normalizedPattern);
  if (cached !== undefined) {
    return cached;
  }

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

export async function upsertMerchantMapping(
  userId: string,
  input: MerchantMappingInput
): Promise<void> {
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

    const docRef = doc(getDb(), "users", userId, "merchantMappings", existing.id);
    await updateDoc(docRef, {
      cleanedName: parsedInput.cleanedName,
      category: parsedInput.category ?? null,
      subcategory: parsedInput.subcategory ?? null,
      confidence,
      source: parsedInput.source,
      useCount: (existing.useCount || 0) + 1,
      lastUsed: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    clearUserLookupCache(userId);
    return;
  }

  const ref = getMappingsRef(userId);
  await addDoc(ref, {
    rawPattern: normalizedPattern,
    cleanedName: parsedInput.cleanedName,
    category: parsedInput.category ?? null,
    subcategory: parsedInput.subcategory ?? null,
    confidence,
    source: parsedInput.source,
    useCount: 1,
    lastUsed: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  clearUserLookupCache(userId);
}

export async function markMerchantMappingUsed(
  userId: string,
  mappingId: string
): Promise<void> {
  const ref = doc(getDb(), "users", userId, "merchantMappings", mappingId);
  await updateDoc(ref, {
    useCount: increment(1),
    lastUsed: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteMerchantMapping(userId: string, mappingId: string): Promise<void> {
  const ref = doc(getDb(), "users", userId, "merchantMappings", mappingId);
  await deleteDoc(ref);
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

  const transactions = await getTransactions(userId, undefined, 5000);
  const matched = transactions.filter((transaction) => {
    const candidate = transaction.rawDescription || transaction.name || "";
    return normalizeMerchantPattern(candidate) === normalizedPattern;
  });

  if (matched.length === 0) return 0;

  const db = getDb();
  const BATCH_SIZE = 400;
  for (let i = 0; i < matched.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = matched.slice(i, i + BATCH_SIZE);

    for (const transaction of chunk) {
      const ref = doc(db, "users", userId, "transactions", transaction.id);
      batch.update(ref, {
        name: cleanedName,
        cleanedMerchant: cleanedName,
        rawDescription: transaction.rawDescription || transaction.name,
        categorizationSource: "manual",
        ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  return matched.length;
}
