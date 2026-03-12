import "server-only";

import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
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
