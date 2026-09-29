import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  orderBy,
  query,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { ImportSource, ImportSourceFormData } from "../types/income";
import { ParsedTransaction } from "../types/import";

function getSourcesRef(userId: string) {
  return collection(getDb(), "users", userId, "importSources");
}

export async function getImportSources(userId: string): Promise<ImportSource[]> {
  const ref = getSourcesRef(userId);
  const q = query(ref, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => {
    const data = doc.data() as Partial<ImportSource>;
    return {
      id: doc.id,
      ...data,
      categoryWeights: data.categoryWeights || {},
      defaultCategory: data.defaultCategory ?? null,
    } as ImportSource;
  });
}

export async function getImportSource(
  userId: string,
  sourceId: string
): Promise<ImportSource | null> {
  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);
  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) return null;

  const data = snapshot.data() as Partial<ImportSource>;
  return {
    id: snapshot.id,
    ...data,
    categoryWeights: data.categoryWeights || {},
    defaultCategory: data.defaultCategory ?? null,
  } as ImportSource;
}

export async function createImportSource(
  userId: string,
  data: ImportSourceFormData
): Promise<string> {
  const ref = getSourcesRef(userId);
  const docRef = await addDoc(ref, {
    name: data.name,
    type: data.type,
    color: data.color || "#6B7280",
    icon: data.icon || "credit-card",
    categoryWeights: data.categoryWeights || {},
    defaultCategory: data.defaultCategory ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateImportSource(
  userId: string,
  sourceId: string,
  data: Partial<ImportSourceFormData>
): Promise<void> {
  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);

  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (data.name !== undefined) updateData.name = data.name;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.color !== undefined) updateData.color = data.color;
  if (data.icon !== undefined) updateData.icon = data.icon;
  if (data.categoryWeights !== undefined) {
    updateData.categoryWeights = data.categoryWeights;
  }
  if (data.defaultCategory !== undefined) {
    updateData.defaultCategory = data.defaultCategory;
  }

  await updateDoc(docRef, updateData);
}

export async function deleteImportSource(
  userId: string,
  sourceId: string
): Promise<void> {
  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);
  await deleteDoc(docRef);
}

export async function touchImportSourceLastUsed(
  userId: string,
  sourceId: string
): Promise<void> {
  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);
  await updateDoc(docRef, {
    lastUsedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function applyImportSourceLearning(
  userId: string,
  sourceId: string,
  importedTransactions: ParsedTransaction[]
): Promise<void> {
  const source = await getImportSource(userId, sourceId);
  if (!source) return;

  const nextWeights: Record<string, number> = {
    ...(source.categoryWeights || {}),
  };

  for (const transaction of importedTransactions) {
    if (!transaction.selected || !transaction.categoryId) continue;
    nextWeights[transaction.categoryId] = (nextWeights[transaction.categoryId] || 0) + 1;
  }

  const defaultCategory =
    Object.entries(nextWeights).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const totalWeight = Object.values(nextWeights).reduce((sum, value) => sum + value, 0);
  const normalizedWeights =
    totalWeight > 0
      ? Object.fromEntries(
          Object.entries(nextWeights).map(([categoryId, weight]) => [
            categoryId,
            Number((weight / totalWeight).toFixed(4)),
          ])
        )
      : {};

  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);
  await updateDoc(docRef, {
    categoryWeights: normalizedWeights,
    defaultCategory,
    updatedAt: serverTimestamp(),
  });
}
