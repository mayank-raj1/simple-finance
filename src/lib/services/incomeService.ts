import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  serverTimestamp,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { MonthlyIncome, MonthlyIncomeFormData } from "../types/income";

function getIncomeRef(userId: string) {
  return collection(getDb(), "users", userId, "monthlyIncome");
}

export async function getMonthlyIncome(
  userId: string,
  yearMonth: string
): Promise<MonthlyIncome | null> {
  const docRef = doc(getDb(), "users", userId, "monthlyIncome", yearMonth);
  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) return null;

  return { id: snapshot.id, ...snapshot.data() } as MonthlyIncome;
}

export async function getAllMonthlyIncomes(
  userId: string
): Promise<MonthlyIncome[]> {
  const ref = getIncomeRef(userId);
  const snapshot = await getDocs(ref);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as MonthlyIncome[];
}

export async function setMonthlyIncome(
  userId: string,
  yearMonth: string,
  data: MonthlyIncomeFormData
): Promise<void> {
  const docRef = doc(getDb(), "users", userId, "monthlyIncome", yearMonth);
  const existing = await getDoc(docRef);

  await setDoc(docRef, {
    amount: Math.round(data.amount * 100), // Convert dollars to cents
    currency: data.currency || "USD",
    notes: data.notes || null,
    ...(existing.exists()
      ? { updatedAt: serverTimestamp() }
      : { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
  });
}

export async function deleteMonthlyIncome(
  userId: string,
  yearMonth: string
): Promise<void> {
  const docRef = doc(getDb(), "users", userId, "monthlyIncome", yearMonth);
  await deleteDoc(docRef);
}
