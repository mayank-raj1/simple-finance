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
  serverTimestamp,
  runTransaction,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Account, AccountFormData, getAccountClassification } from "../types/account";

// Get the accounts collection reference for a user
function getAccountsRef(userId: string) {
  return collection(getDb(), "users", userId, "accounts");
}

// Get all accounts for a user
export async function getAccounts(userId: string): Promise<Account[]> {
  const accountsRef = getAccountsRef(userId);
  const q = query(accountsRef, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Account[];
}

// Get accounts by classification (assets or liabilities)
export async function getAccountsByClassification(
  userId: string,
  classification: "asset" | "liability"
): Promise<Account[]> {
  const accountsRef = getAccountsRef(userId);
  const q = query(
    accountsRef,
    where("classification", "==", classification),
    where("status", "==", "active"),
    orderBy("createdAt", "desc")
  );
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Account[];
}

// Get a single account
export async function getAccount(
  userId: string,
  accountId: string
): Promise<Account | null> {
  const accountRef = doc(getDb(), "users", userId, "accounts", accountId);
  const snapshot = await getDoc(accountRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Account;
}

// Create a new account
export async function createAccount(
  userId: string,
  data: AccountFormData
): Promise<string> {
  const accountsRef = getAccountsRef(userId);

  const docRef = await addDoc(accountsRef, {
    ...data,
    balance: Math.round(data.balance * 100), // Convert to cents
    classification: getAccountClassification(data.type),
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// Update an account
export async function updateAccount(
  userId: string,
  accountId: string,
  data: Partial<AccountFormData>
): Promise<void> {
  const accountRef = doc(getDb(), "users", userId, "accounts", accountId);

  const updateData: Record<string, unknown> = {
    ...data,
    updatedAt: serverTimestamp(),
  };

  // If balance is being updated, convert to cents
  if (data.balance !== undefined) {
    updateData.balance = Math.round(data.balance * 100);
  }

  // If type is being updated, recalculate classification
  if (data.type) {
    updateData.classification = getAccountClassification(data.type);
  }

  await updateDoc(accountRef, updateData);
}

// Update account balance (used by transaction service)
export async function updateAccountBalance(
  userId: string,
  accountId: string,
  amountDelta: number
): Promise<void> {
  const accountRef = doc(getDb(), "users", userId, "accounts", accountId);

  await runTransaction(getDb(), async (transaction) => {
    const accountDoc = await transaction.get(accountRef);

    if (!accountDoc.exists()) {
      throw new Error("Account not found");
    }

    const currentBalance = accountDoc.data().balance || 0;
    const newBalance = currentBalance + amountDelta;

    transaction.update(accountRef, {
      balance: newBalance,
      updatedAt: serverTimestamp(),
    });
  });
}

// Delete an account
export async function deleteAccount(
  userId: string,
  accountId: string
): Promise<void> {
  const accountRef = doc(getDb(), "users", userId, "accounts", accountId);
  await deleteDoc(accountRef);
}

// Calculate total balance by classification
export async function getTotalsByClassification(
  userId: string
): Promise<{ assets: number; liabilities: number; netWorth: number }> {
  const accounts = await getAccounts(userId);

  const totals = accounts.reduce(
    (acc, account) => {
      if (account.status !== "active") return acc;

      if (account.classification === "asset") {
        acc.assets += account.balance;
      } else {
        acc.liabilities += account.balance;
      }

      return acc;
    },
    { assets: 0, liabilities: 0 }
  );

  return {
    ...totals,
    netWorth: totals.assets - totals.liabilities,
  };
}
