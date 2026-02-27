import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { ImportSource } from "@/lib/types/income";

export async function getImportSourceServer(
  userId: string,
  sourceId: string
): Promise<ImportSource | null> {
  const snapshot = await adminDb()
    .collection("users")
    .doc(userId)
    .collection("importSources")
    .doc(sourceId)
    .get();

  if (!snapshot.exists) return null;

  const data = snapshot.data() as Partial<ImportSource>;
  return {
    id: snapshot.id,
    ...data,
    categoryWeights: data.categoryWeights || {},
    defaultCategory: data.defaultCategory ?? null,
  } as ImportSource;
}
