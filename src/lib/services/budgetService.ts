import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Budget, BudgetFormData, BudgetWithActuals } from "../types/budget";
import { getTransactions } from "./transactionService";

// Get the budgets collection reference for a user
function getBudgetsRef(userId: string) {
  return collection(getDb(), "users", userId, "budgets");
}

// Get all budgets for a user with optional year filter
export async function getBudgets(userId: string, year?: number): Promise<Budget[]> {
  const budgetsRef = getBudgetsRef(userId);

  let q = query(budgetsRef, orderBy("year", "desc"), orderBy("month", "desc"));

  if (year) {
    q = query(budgetsRef, where("year", "==", year), orderBy("month", "desc"));
  }

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Budget[];
}

// Get a single budget
export async function getBudget(
  userId: string,
  budgetId: string
): Promise<Budget | null> {
  const budgetRef = doc(getDb(), "users", userId, "budgets", budgetId);
  const snapshot = await getDoc(budgetRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Budget;
}

// Get budget by month and year
export async function getBudgetByMonth(
  userId: string,
  year: number,
  month: number
): Promise<Budget | null> {
  const budgetsRef = getBudgetsRef(userId);
  const q = query(
    budgetsRef,
    where("year", "==", year),
    where("month", "==", month)
  );

  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    return null;
  }

  return {
    id: snapshot.docs[0].id,
    ...snapshot.docs[0].data(),
  } as Budget;
}

// Create a new budget
export async function createBudget(
  userId: string,
  data: BudgetFormData
): Promise<string> {
  const budgetsRef = getBudgetsRef(userId);

  const docRef = await addDoc(budgetsRef, {
    month: data.month,
    year: data.year,
    expectedIncome: data.expectedIncome,
    allocations: data.allocations,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// Update a budget
export async function updateBudget(
  userId: string,
  budgetId: string,
  data: Partial<BudgetFormData>
): Promise<void> {
  const budgetRef = doc(getDb(), "users", userId, "budgets", budgetId);

  await updateDoc(budgetRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

// Delete a budget
export async function deleteBudget(
  userId: string,
  budgetId: string
): Promise<void> {
  const budgetRef = doc(getDb(), "users", userId, "budgets", budgetId);
  await deleteDoc(budgetRef);
}

// Get budget with actual spending data
export async function getBudgetWithActuals(
  userId: string,
  year: number,
  month: number
): Promise<BudgetWithActuals | null> {
  const budget = await getBudgetByMonth(userId, year, month);

  if (!budget) {
    return null;
  }

  // Get transactions for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const transactions = await getTransactions(userId, {
    startDate,
    endDate,
  }, 1000); // Get up to 1000 transactions for the month

  // Calculate actuals
  let actualIncome = 0;
  let actualExpenses = 0;
  const categoryActuals: Record<string, number> = {};

  transactions.forEach((tx) => {
    if (tx.excluded) return;

    if (tx.amount < 0) {
      // Income (negative amounts)
      actualIncome += Math.abs(tx.amount);
    } else {
      // Expense (positive amounts)
      actualExpenses += tx.amount;

      // Track by category
      if (tx.categoryId) {
        categoryActuals[tx.categoryId] = (categoryActuals[tx.categoryId] || 0) + tx.amount;
      }
    }
  });

  return {
    ...budget,
    actualIncome,
    actualExpenses,
    categoryActuals,
  };
}
