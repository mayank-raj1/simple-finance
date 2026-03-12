import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { Category } from "@/lib/types/category";

export async function getCategoriesServer(userId: string): Promise<Category[]> {
  const snapshot = await adminDb()
    .collection("users")
    .doc(userId)
    .collection("categories")
    .orderBy("order", "asc")
    .get();

  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as Category[];
}
