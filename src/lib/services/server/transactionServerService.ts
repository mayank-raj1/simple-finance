import "server-only";

import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { getCategoriesServer } from "@/lib/services/server/categoryServerService";
import { ParsedTransaction } from "@/lib/types/import";
import { Transaction, TransactionFilters } from "@/lib/types/transaction";

function getTransactionsCollection(userId: string) {
  return adminDb().collection("users").doc(userId).collection("transactions");
}

export async function getTransactionsServer(
  userId: string,
  filters?: TransactionFilters,
  limitCount: number | null = 50
): Promise<Transaction[]> {
  let q: FirebaseFirestore.Query = getTransactionsCollection(userId).orderBy("date", "desc");

  if (limitCount !== null) {
    q = q.limit(limitCount);
  }
  if (filters?.importSourceId) {
    q = q.where("importSourceId", "==", filters.importSourceId);
  }
  if (filters?.categoryId) {
    q = q.where("categoryId", "==", filters.categoryId);
  }
  if (filters?.type) {
    q = q.where("type", "==", filters.type);
  }
  if (filters?.startDate) {
    q = q.where("date", ">=", Timestamp.fromDate(filters.startDate));
  }
  if (filters?.endDate) {
    q = q.where("date", "<=", Timestamp.fromDate(filters.endDate));
  }

  const snapshot = await q.get();
  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as Transaction[];
}

export async function updateTransactionMerchantDetailsServer(
  userId: string,
  transactionId: string,
  details: {
    rawDescription?: string;
    cleanedMerchant?: string;
    categoryId?: string | null;
    categoryName?: string | null;
    categoryColor?: string | null;
  }
): Promise<void> {
  const ref = getTransactionsCollection(userId).doc(transactionId);
  const updateData: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (details.rawDescription !== undefined) {
    updateData.rawDescription = details.rawDescription || null;
  }

  if (details.cleanedMerchant !== undefined) {
    updateData.cleanedMerchant = details.cleanedMerchant || null;
    if (details.cleanedMerchant) {
      updateData.name = details.cleanedMerchant;
    }
  }

  if (details.categoryId !== undefined) {
    updateData.categoryId = details.categoryId || null;
    updateData.categoryName = details.categoryName || null;
    updateData.categoryColor = details.categoryColor || null;
  }

  await ref.update(updateData);
}

export async function createBulkTransactionsServer(
  userId: string,
  importSourceId: string | null,
  transactions: ParsedTransaction[],
  importSourceName?: string
): Promise<{ imported: number; transactionIds: string[] }> {
  const selectedTransactions = transactions.filter((transaction) => transaction.selected);

  if (selectedTransactions.length === 0) {
    return { imported: 0, transactionIds: [] };
  }

  const categories = await getCategoriesServer(userId);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const transactionIds: string[] = [];
  const BATCH_SIZE = 500;

  for (let startIndex = 0; startIndex < selectedTransactions.length; startIndex += BATCH_SIZE) {
    const batchTransactions = selectedTransactions.slice(startIndex, startIndex + BATCH_SIZE);
    const batch = adminDb().batch();

    for (const transaction of batchTransactions) {
      const ref = getTransactionsCollection(userId).doc();
      const category = transaction.categoryId
        ? categoryById.get(transaction.categoryId)
        : null;
      const cleanedMerchant = transaction.cleanedMerchant || transaction.name;
      const rawDescription = transaction.rawDescription || transaction.name;

      transactionIds.push(ref.id);
      batch.set(ref, {
        type: transaction.type,
        name: cleanedMerchant,
        amount: Math.abs(transaction.amount),
        currency: "USD",
        date: Timestamp.fromDate(transaction.date),
        categoryId: transaction.categoryId || null,
        tagIds: transaction.tagIds || [],
        notes: transaction.notes || null,
        excluded: false,
        rawDescription,
        cleanedMerchant,
        categorizationConfidence: transaction.categorizationConfidence ?? null,
        categorizationTier: transaction.categorizationTier ?? null,
        categorizationSource: transaction.categorizationSource ?? null,
        importSourceId: importSourceId || null,
        importSourceName: importSourceName || null,
        categoryName: category?.name || null,
        categoryColor: category?.color || null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();
  }

  return { imported: selectedTransactions.length, transactionIds };
}
