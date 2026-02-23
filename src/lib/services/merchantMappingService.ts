import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import {
  MerchantMapping,
  MerchantMappingInput,
} from "../types/merchantMapping";
import { getTransactions } from "./transactionService";

function getMappingsRef(userId: string) {
  return collection(getDb(), "users", userId, "merchantMappings");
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

export async function getMerchantMappingByPattern(
  userId: string,
  rawPattern: string
): Promise<MerchantMapping | null> {
  const normalizedPattern = normalizeMerchantPattern(rawPattern);
  if (!normalizedPattern) return null;

  const q = query(
    getMappingsRef(userId),
    where("rawPattern", "==", normalizedPattern)
  );

  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const first = snapshot.docs[0];
  return {
    id: first.id,
    ...first.data(),
  } as MerchantMapping;
}

export async function upsertMerchantMapping(
  userId: string,
  input: MerchantMappingInput
): Promise<void> {
  const normalizedPattern = normalizeMerchantPattern(input.rawPattern);
  if (!normalizedPattern) {
    throw new Error("Merchant pattern cannot be empty.");
  }

  const existing = await getMerchantMappingByPattern(userId, normalizedPattern);
  const confidence = normalizeConfidence(input.confidence);

  if (existing) {
    const docRef = doc(getDb(), "users", userId, "merchantMappings", existing.id);
    await updateDoc(docRef, {
      cleanedName: input.cleanedName,
      category: input.category ?? null,
      subcategory: input.subcategory ?? null,
      confidence,
      source: input.source,
      useCount: (existing.useCount || 0) + 1,
      lastUsed: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const ref = getMappingsRef(userId);
  await addDoc(ref, {
    rawPattern: normalizedPattern,
    cleanedName: input.cleanedName,
    category: input.category ?? null,
    subcategory: input.subcategory ?? null,
    confidence,
    source: input.source,
    useCount: 1,
    lastUsed: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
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
