import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Transaction, TransactionFormData, TransactionFilters } from "../types/transaction";
import { ParsedTransaction } from "../types/import";
import { getCategories } from "./categoryService";

function getTransactionsRef(userId: string) {
  return collection(getDb(), "users", userId, "transactions");
}

export async function getTransactions(
  userId: string,
  filters?: TransactionFilters,
  limitCount: number | null = 50
): Promise<Transaction[]> {
  const transactionsRef = getTransactionsRef(userId);

  let q = query(transactionsRef, orderBy("date", "desc"));

  if (limitCount !== null) {
    q = query(q, limit(limitCount));
  }

  if (filters?.importSourceId) {
    q = query(q, where("importSourceId", "==", filters.importSourceId));
  }

  if (filters?.categoryId) {
    q = query(q, where("categoryId", "==", filters.categoryId));
  }

  if (filters?.type) {
    q = query(q, where("type", "==", filters.type));
  }

  if (filters?.startDate) {
    q = query(q, where("date", ">=", Timestamp.fromDate(filters.startDate)));
  }

  if (filters?.endDate) {
    q = query(q, where("date", "<=", Timestamp.fromDate(filters.endDate)));
  }

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Transaction[];
}

export async function getTransaction(
  userId: string,
  transactionId: string
): Promise<Transaction | null> {
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);
  const snapshot = await getDoc(transactionRef);

  if (!snapshot.exists()) return null;

  return { id: snapshot.id, ...snapshot.data() } as Transaction;
}

export async function createTransaction(
  userId: string,
  data: TransactionFormData,
  categoryName?: string,
  categoryColor?: string,
  importSourceName?: string
): Promise<string> {
  const transactionsRef = getTransactionsRef(userId);

  const amount = Math.abs(data.amount) * 100; // Always store positive cents

  const docRef = await addDoc(transactionsRef, {
    type: data.type,
    name: data.name,
    amount,
    currency: "USD",
    date: Timestamp.fromDate(data.date),
    categoryId: data.categoryId || null,
    tagIds: data.tagIds || [],
    notes: data.notes || null,
    excluded: false,
    importSourceId: data.importSourceId || null,
    importSourceName: importSourceName || null,
    categoryName: categoryName || null,
    categoryColor: categoryColor || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  data: Partial<TransactionFormData>,
  categoryName?: string,
  categoryColor?: string
): Promise<void> {
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);

  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (data.name !== undefined) updateData.name = data.name;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.categoryId !== undefined) {
    const normalizedCategoryId = data.categoryId || null;
    updateData.categoryId = normalizedCategoryId;

    if (!normalizedCategoryId) {
      // Category cleared: also clear denormalized fields.
      updateData.categoryName = null;
      updateData.categoryColor = null;
    } else {
      // Category set: only update denormalized fields when values are provided.
      if (categoryName !== undefined) {
        updateData.categoryName = categoryName || null;
      }
      if (categoryColor !== undefined) {
        updateData.categoryColor = categoryColor || null;
      }
    }
  }
  if (data.tagIds !== undefined) updateData.tagIds = data.tagIds;
  if (data.date !== undefined) updateData.date = Timestamp.fromDate(data.date);

  if (data.amount !== undefined) {
    updateData.amount = Math.abs(data.amount) * 100;
  }

  if (data.importSourceId !== undefined) {
    updateData.importSourceId = data.importSourceId || null;
  }

  await updateDoc(transactionRef, updateData);
}

export async function updateTransactionMerchantDetails(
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
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);
  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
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

  await updateDoc(transactionRef, updateData);
}

export async function syncTransactionCategoryMetadata(
  userId: string,
  categoryId: string,
  metadata: {
    categoryName?: string | null;
    categoryColor?: string | null;
  }
): Promise<{ updatedCount: number }> {
  const shouldUpdateName = metadata.categoryName !== undefined;
  const shouldUpdateColor = metadata.categoryColor !== undefined;

  if (!shouldUpdateName && !shouldUpdateColor) {
    return { updatedCount: 0 };
  }

  const transactionsRef = getTransactionsRef(userId);
  const snapshot = await getDocs(query(transactionsRef, where("categoryId", "==", categoryId)));

  if (snapshot.empty) {
    return { updatedCount: 0 };
  }

  const docs = snapshot.docs;
  const BATCH_SIZE = 500;

  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const chunk = docs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(getDb());

    chunk.forEach((transactionDoc) => {
      const updateData: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };

      if (shouldUpdateName) {
        updateData.categoryName = metadata.categoryName ?? null;
      }
      if (shouldUpdateColor) {
        updateData.categoryColor = metadata.categoryColor ?? null;
      }

      batch.update(transactionDoc.ref, updateData);
    });

    await batch.commit();
  }

  return { updatedCount: docs.length };
}

export async function deleteTransaction(
  userId: string,
  transactionId: string
): Promise<void> {
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);
  await deleteDoc(transactionRef);
}

export async function getRecentTransactions(
  userId: string,
  count: number = 10
): Promise<Transaction[]> {
  return getTransactions(userId, undefined, count);
}

export async function getMonthlyTotals(
  userId: string,
  year: number,
  month: number
): Promise<{ income: number; expenses: number; net: number }> {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const transactions = await getTransactions(userId, {
    startDate,
    endDate,
  }, null);

  const totals = transactions.reduce(
    (acc, tx) => {
      if (tx.excluded) return acc;

      if (tx.type === "income") {
        acc.income += tx.amount;
      } else {
        acc.expenses += tx.amount;
      }

      return acc;
    },
    { income: 0, expenses: 0 }
  );

  return {
    ...totals,
    net: totals.income - totals.expenses,
  };
}

export async function getSpendingByCategory(
  userId: string,
  year: number,
  month: number
): Promise<{ categoryId: string; categoryName: string; categoryColor: string; total: number }[]> {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const transactions = await getTransactions(
    userId,
    { startDate, endDate, type: "expense" },
    10000
  );

  const categoryMap = new Map<
    string,
    { categoryName: string; categoryColor: string; total: number }
  >();

  for (const tx of transactions) {
    if (tx.excluded) continue;

    const catId = tx.categoryId || "uncategorized";
    const existing = categoryMap.get(catId);

    if (existing) {
      existing.total += tx.amount;
    } else {
      categoryMap.set(catId, {
        categoryName: tx.categoryName || "Uncategorized",
        categoryColor: tx.categoryColor || "#94A3B8",
        total: tx.amount,
      });
    }
  }

  return Array.from(categoryMap.entries())
    .map(([categoryId, data]) => ({ categoryId, ...data }))
    .sort((a, b) => b.total - a.total);
}

export async function createBulkTransactions(
  userId: string,
  importSourceId: string | null,
  transactions: ParsedTransaction[],
  importSourceName?: string
): Promise<{ imported: number }> {
  const db = getDb();
  const transactionsRef = getTransactionsRef(userId);
  const categories = await getCategories(userId);
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  const selectedTransactions = transactions.filter((t) => t.selected);

  if (selectedTransactions.length === 0) {
    return { imported: 0 };
  }

  const BATCH_SIZE = 500;
  const batches: typeof selectedTransactions[] = [];

  for (let i = 0; i < selectedTransactions.length; i += BATCH_SIZE) {
    batches.push(selectedTransactions.slice(i, i + BATCH_SIZE));
  }

  for (const batchTransactions of batches) {
    const batch = writeBatch(db);

    batchTransactions.forEach((tx) => {
      const newDocRef = doc(transactionsRef);
      const normalizedCategoryId = tx.categoryId || null;
      const category = normalizedCategoryId ? categoryById.get(normalizedCategoryId) : null;
      const cleanedMerchant = tx.cleanedMerchant || tx.name;
      const rawDescription = tx.rawDescription || tx.name;

      batch.set(newDocRef, {
        type: tx.type,
        name: cleanedMerchant,
        amount: Math.abs(tx.amount), // Store positive cents
        currency: "USD",
        date: Timestamp.fromDate(tx.date),
        categoryId: normalizedCategoryId,
        tagIds: tx.tagIds || [],
        notes: tx.notes || null,
        excluded: false,
        rawDescription,
        cleanedMerchant,
        categorizationConfidence: tx.categorizationConfidence ?? null,
        categorizationTier: tx.categorizationTier ?? null,
        categorizationSource: tx.categorizationSource ?? null,
        importSourceId: importSourceId || null,
        importSourceName: importSourceName || null,
        categoryName: category?.name || null,
        categoryColor: category?.color || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  }

  return { imported: selectedTransactions.length };
}
