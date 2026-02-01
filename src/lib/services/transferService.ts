import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Transaction } from "../types/transaction";
import { TransferPair } from "../types/transfer";

/**
 * Detect potential transfers between transactions
 * Criteria:
 * 1. Amounts are opposite (one positive, one negative, same absolute value)
 * 2. Different accounts
 * 3. Same or close date (within 3 days)
 */
export function detectTransfers(transactions: Transaction[]): TransferPair[] {
  const pairs: TransferPair[] = [];
  const usedTransactionIds = new Set<string>();

  // Sort transactions by date
  const sortedTransactions = [...transactions].sort((a, b) => {
    return a.date.toMillis() - b.date.toMillis();
  });

  for (let i = 0; i < sortedTransactions.length; i++) {
    const tx1 = sortedTransactions[i];

    // Skip if already linked or already used in a pair
    if (tx1.linkedTransactionId || usedTransactionIds.has(tx1.id)) {
      continue;
    }

    // Look for matching transaction within next transactions (within 3 days)
    for (let j = i + 1; j < sortedTransactions.length; j++) {
      const tx2 = sortedTransactions[j];

      // Skip if already linked or already used in a pair
      if (tx2.linkedTransactionId || usedTransactionIds.has(tx2.id)) {
        continue;
      }

      // Check if dates are within 3 days
      const daysDiff = Math.abs(tx1.date.toMillis() - tx2.date.toMillis()) / (1000 * 60 * 60 * 24);
      if (daysDiff > 3) {
        // Since transactions are sorted, we can break if difference is too large
        break;
      }

      // Check if amounts are opposite and equal in absolute value
      const amountsMatch = Math.abs(tx1.amount) === Math.abs(tx2.amount);
      const signsOpposite = (tx1.amount > 0 && tx2.amount < 0) || (tx1.amount < 0 && tx2.amount > 0);
      const differentAccounts = tx1.accountId !== tx2.accountId;

      if (amountsMatch && signsOpposite && differentAccounts) {
        // Calculate confidence score
        // Same day = 1.0, 1 day apart = 0.9, 2 days = 0.8, 3 days = 0.7
        const confidence = Math.max(0.7, 1.0 - (daysDiff * 0.1));

        // Determine which is from and which is to
        const fromAccountId = tx1.amount > 0 ? tx1.accountId : tx2.accountId;
        const toAccountId = tx1.amount > 0 ? tx2.accountId : tx1.accountId;

        pairs.push({
          id: `${tx1.id}_${tx2.id}`,
          transaction1Id: tx1.id,
          transaction2Id: tx2.id,
          amount: Math.abs(tx1.amount),
          date: tx1.date.toDate(),
          fromAccountId,
          toAccountId,
          confidence,
        });

        usedTransactionIds.add(tx1.id);
        usedTransactionIds.add(tx2.id);
        break; // Found a match for tx1, move to next transaction
      }
    }
  }

  // Sort by confidence (highest first) and then by date (most recent first)
  return pairs.sort((a, b) => {
    if (a.confidence !== b.confidence) {
      return b.confidence - a.confidence;
    }
    return b.date.getTime() - a.date.getTime();
  });
}

/**
 * Link two transactions as a transfer pair
 */
export async function linkTransfer(
  userId: string,
  transaction1Id: string,
  transaction2Id: string
): Promise<void> {
  const db = getDb();

  const tx1Ref = doc(db, "users", userId, "transactions", transaction1Id);
  const tx2Ref = doc(db, "users", userId, "transactions", transaction2Id);

  // Update both transactions
  await Promise.all([
    updateDoc(tx1Ref, {
      linkedTransactionId: transaction2Id,
      isTransfer: true,
      updatedAt: serverTimestamp(),
    }),
    updateDoc(tx2Ref, {
      linkedTransactionId: transaction1Id,
      isTransfer: true,
      updatedAt: serverTimestamp(),
    }),
  ]);
}

/**
 * Unlink a transfer pair
 */
export async function unlinkTransfer(
  userId: string,
  transactionId: string
): Promise<void> {
  const db = getDb();

  // Get the linked transaction ID first
  const txRef = doc(db, "users", userId, "transactions", transactionId);
  const snapshot = await (await import("firebase/firestore")).getDoc(txRef);

  if (!snapshot.exists()) {
    throw new Error("Transaction not found");
  }

  const transaction = snapshot.data() as Transaction;
  const linkedId = transaction.linkedTransactionId;

  if (!linkedId) {
    throw new Error("Transaction is not linked to a transfer");
  }

  const linkedTxRef = doc(db, "users", userId, "transactions", linkedId);

  // Remove linkedTransactionId and isTransfer from both transactions
  await Promise.all([
    updateDoc(txRef, {
      linkedTransactionId: null,
      isTransfer: false,
      updatedAt: serverTimestamp(),
    }),
    updateDoc(linkedTxRef, {
      linkedTransactionId: null,
      isTransfer: false,
      updatedAt: serverTimestamp(),
    }),
  ]);
}
