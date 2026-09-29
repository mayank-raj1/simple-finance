import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Tag, TagFormData } from "../types/tag";

// Get the tags collection reference for a user
function getTagsRef(userId: string) {
  return collection(getDb(), "users", userId, "tags");
}

// Get all tags for a user
export async function getTags(userId: string): Promise<Tag[]> {
  const tagsRef = getTagsRef(userId);
  const q = query(tagsRef, orderBy("name", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Tag[];
}

// Create a new tag
export async function createTag(
  userId: string,
  data: TagFormData
): Promise<string> {
  const tagsRef = getTagsRef(userId);

  const docRef = await addDoc(tagsRef, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// Update a tag
export async function updateTag(
  userId: string,
  tagId: string,
  data: Partial<TagFormData>
): Promise<void> {
  const tagRef = doc(getDb(), "users", userId, "tags", tagId);
  await updateDoc(tagRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

// Delete a tag
export async function deleteTag(
  userId: string,
  tagId: string
): Promise<void> {
  const tagRef = doc(getDb(), "users", userId, "tags", tagId);
  await deleteDoc(tagRef);
}
