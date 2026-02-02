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
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Transaction, TransactionFormData, TransactionFilters } from "../types/transaction";
import { ParsedTransaction } from "../types/import";

// Get the transactions collection reference for a user
function getTransactionsRef(userId: string) {
  return collection(getDb(), "users", userId, "transactions");
}

// Get all transactions for a user with optional filters
export async function getTransactions(
  userId: string,
  filters?: TransactionFilters,
  limitCount: number = 50
): Promise<Transaction[]> {
  const transactionsRef = getTransactionsRef(userId);

  let q = query(transactionsRef, orderBy("date", "desc"), limit(limitCount));

  // Apply filters
  if (filters?.accountId) {
    q = query(q, where("accountId", "==", filters.accountId));
  }

  if (filters?.categoryId) {
    q = query(q, where("categoryId", "==", filters.categoryId));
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

// Get a single transaction
export async function getTransaction(
  userId: string,
  transactionId: string
): Promise<Transaction | null> {
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);
  const snapshot = await getDoc(transactionRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Transaction;
}

// Create a new transaction
export async function createTransaction(
  userId: string,
  data: TransactionFormData,
  categoryName?: string,
  categoryColor?: string,
  accountName?: string
): Promise<string> {
  const transactionsRef = getTransactionsRef(userId);

  // Convert amount based on type (expense = positive, income = negative)
  const amount =
    data.type === "expense"
      ? Math.abs(data.amount) * 100 // Positive for expenses (in cents)
      : -Math.abs(data.amount) * 100; // Negative for income (in cents)

  const docRef = await addDoc(transactionsRef, {
    accountId: data.accountId,
    name: data.name,
    amount,
    currency: "USD", // TODO: Get from user preferences
    date: Timestamp.fromDate(data.date),
    categoryId: data.categoryId || null,
    tagIds: data.tagIds || [],
    notes: data.notes || null,
    excluded: false,
    // Denormalized fields
    categoryName: categoryName || null,
    categoryColor: categoryColor || null,
    accountName: accountName || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Update account balance
  const accountRef = doc(getDb(), "users", userId, "accounts", data.accountId);
  await runTransaction(getDb(), async (transaction) => {
    const accountDoc = await transaction.get(accountRef);
    if (accountDoc.exists()) {
      const currentBalance = accountDoc.data().balance || 0;
      // For expenses (positive amount), subtract from balance
      // For income (negative amount), add to balance (subtracting negative)
      const newBalance = currentBalance - amount;
      transaction.update(accountRef, {
        balance: newBalance,
        updatedAt: serverTimestamp(),
      });
    }
  });

  return docRef.id;
}

// Update a transaction
export async function updateTransaction(
  userId: string,
  transactionId: string,
  data: Partial<TransactionFormData>,
  categoryName?: string,
  categoryColor?: string
): Promise<void> {
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);

  // Get the current transaction to calculate balance difference
  const currentTx = await getTransaction(userId, transactionId);
  if (!currentTx) {
    throw new Error("Transaction not found");
  }

  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (data.name !== undefined) updateData.name = data.name;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.categoryId !== undefined) {
    updateData.categoryId = data.categoryId;
    if (categoryName) updateData.categoryName = categoryName;
    if (categoryColor) updateData.categoryColor = categoryColor;
  }
  if (data.tagIds !== undefined) updateData.tagIds = data.tagIds;
  if (data.date !== undefined) updateData.date = Timestamp.fromDate(data.date);

  // Handle amount change
  if (data.amount !== undefined && data.type !== undefined) {
    const newAmount =
      data.type === "expense"
        ? Math.abs(data.amount) * 100
        : -Math.abs(data.amount) * 100;

    updateData.amount = newAmount;

    // Update account balance
    const amountDifference = currentTx.amount - newAmount;
    if (amountDifference !== 0) {
      const accountRef = doc(getDb(), "users", userId, "accounts", currentTx.accountId);
      await runTransaction(getDb(), async (transaction) => {
        const accountDoc = await transaction.get(accountRef);
        if (accountDoc.exists()) {
          const currentBalance = accountDoc.data().balance || 0;
          const newBalance = currentBalance + amountDifference;
          transaction.update(accountRef, {
            balance: newBalance,
            updatedAt: serverTimestamp(),
          });
        }
      });
    }
  }

  await updateDoc(transactionRef, updateData);
}

// Delete a transaction
export async function deleteTransaction(
  userId: string,
  transactionId: string
): Promise<void> {
  // Get the transaction first to update account balance
  const transaction = await getTransaction(userId, transactionId);
  if (!transaction) {
    throw new Error("Transaction not found");
  }

  // Update account balance (add back the amount)
  const accountRef = doc(getDb(), "users", userId, "accounts", transaction.accountId);
  await runTransaction(getDb(), async (dbTransaction) => {
    const accountDoc = await dbTransaction.get(accountRef);
    if (accountDoc.exists()) {
      const currentBalance = accountDoc.data().balance || 0;
      const newBalance = currentBalance + transaction.amount;
      dbTransaction.update(accountRef, {
        balance: newBalance,
        updatedAt: serverTimestamp(),
      });
    }
  });

  // Delete the transaction
  const transactionRef = doc(getDb(), "users", userId, "transactions", transactionId);
  await deleteDoc(transactionRef);
}

// Get recent transactions
export async function getRecentTransactions(
  userId: string,
  count: number = 10
): Promise<Transaction[]> {
  return getTransactions(userId, undefined, count);
}

// Get monthly totals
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
  });

  const totals = transactions.reduce(
    (acc, tx) => {
      if (tx.excluded) return acc;

      if (tx.amount < 0) {
        acc.income += Math.abs(tx.amount);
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

// Create multiple transactions in bulk (for CSV import)
export async function createBulkTransactions(
  userId: string,
  accountId: string,
  transactions: ParsedTransaction[],
  accountName?: string
): Promise<{ imported: number }> {
  const db = getDb();
  const transactionsRef = getTransactionsRef(userId);

  // Filter only selected transactions
  const selectedTransactions = transactions.filter((t) => t.selected);

  if (selectedTransactions.length === 0) {
    return { imported: 0 };
  }

  // Firestore supports max 500 operations per batch
  const BATCH_SIZE = 500;
  const batches: typeof selectedTransactions[] = [];

  for (let i = 0; i < selectedTransactions.length; i += BATCH_SIZE) {
    batches.push(selectedTransactions.slice(i, i + BATCH_SIZE));
  }

  // Calculate total balance change
  const totalBalanceChange = selectedTransactions.reduce((sum, tx) => {
    return sum + tx.amount;
  }, 0);

  // Process each batch
  for (const batchTransactions of batches) {
    const batch = writeBatch(db);

    batchTransactions.forEach((tx) => {
      const newDocRef = doc(transactionsRef);

      batch.set(newDocRef, {
        accountId,
        name: tx.name,
        amount: tx.amount,
        currency: "USD",
        date: Timestamp.fromDate(tx.date),
        categoryId: tx.categoryId || null,
        tagIds: tx.tagIds || [],
        notes: tx.notes || null,
        excluded: false,
        // Denormalized fields
        categoryName: null,
        categoryColor: null,
        accountName: accountName || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  }

  // Update account balance atomically
  const accountRef = doc(db, "users", userId, "accounts", accountId);
  await runTransaction(db, async (transaction) => {
    const accountDoc = await transaction.get(accountRef);
    if (accountDoc.exists()) {
      const currentBalance = accountDoc.data().balance || 0;
      // For expenses (positive amount), subtract from balance
      // For income (negative amount), add to balance (subtracting negative)
      const newBalance = currentBalance - totalBalanceChange;
      transaction.update(accountRef, {
        balance: newBalance,
        updatedAt: serverTimestamp(),
      });
    }
  });

  return { imported: selectedTransactions.length };
}
