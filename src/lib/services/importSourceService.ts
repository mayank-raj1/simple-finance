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
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { ImportSource, ImportSourceFormData } from "../types/income";

function getSourcesRef(userId: string) {
  return collection(getDb(), "users", userId, "importSources");
}

export async function getImportSources(userId: string): Promise<ImportSource[]> {
  const ref = getSourcesRef(userId);
  const q = query(ref, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as ImportSource[];
}

export async function getImportSource(
  userId: string,
  sourceId: string
): Promise<ImportSource | null> {
  const docRef = doc(getDb(), "users", userId, "importSources", sourceId);
  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) return null;

  return { id: snapshot.id, ...snapshot.data() } as ImportSource;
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
