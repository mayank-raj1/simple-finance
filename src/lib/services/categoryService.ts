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
  writeBatch,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Category, CategoryFormData, DEFAULT_CATEGORIES } from "../types/category";

// Get the categories collection reference for a user
function getCategoriesRef(userId: string) {
  return collection(getDb(), "users", userId, "categories");
}

// Get all categories for a user
export async function getCategories(userId: string): Promise<Category[]> {
  const categoriesRef = getCategoriesRef(userId);
  const q = query(categoriesRef, orderBy("order", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Category[];
}

// Create a new category
export async function createCategory(
  userId: string,
  data: CategoryFormData
): Promise<string> {
  const categoriesRef = getCategoriesRef(userId);

  // Get the current highest order
  const categories = await getCategories(userId);
  const maxOrder = categories.reduce((max, cat) => Math.max(max, cat.order), 0);

  const docRef = await addDoc(categoriesRef, {
    ...data,
    order: maxOrder + 1,
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

// Update a category
export async function updateCategory(
  userId: string,
  categoryId: string,
  data: Partial<CategoryFormData>
): Promise<void> {
  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  await updateDoc(categoryRef, data);
}

// Delete a category
export async function deleteCategory(
  userId: string,
  categoryId: string
): Promise<void> {
  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  await deleteDoc(categoryRef);
}

// Seed default categories for a new user
export async function seedDefaultCategories(userId: string): Promise<void> {
  const batch = writeBatch(getDb());
  const categoriesRef = getCategoriesRef(userId);

  DEFAULT_CATEGORIES.forEach((category, index) => {
    const docRef = doc(categoriesRef);
    batch.set(docRef, {
      ...category,
      order: index,
      createdAt: serverTimestamp(),
    });
  });

  await batch.commit();
}
