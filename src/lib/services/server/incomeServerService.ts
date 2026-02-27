import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { MonthlyIncome } from "@/lib/types/income";

export async function getAllMonthlyIncomesServer(userId: string): Promise<MonthlyIncome[]> {
  const snapshot = await adminDb()
    .collection("users")
    .doc(userId)
    .collection("monthlyIncome")
    .get();

  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as MonthlyIncome[];
}
