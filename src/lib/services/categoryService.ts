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
  limit,
  serverTimestamp,
  writeBatch,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import {
  Category,
  CategoryFormData,
  CategoryReorderItem,
  DEFAULT_CATEGORIES,
} from "../types/category";
import { inferBudgetRole } from "../utils/budgetRole";

function getCategoriesRef(userId: string) {
  return collection(getDb(), "users", userId, "categories");
}

function slugifyCategoryKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getDefaultCategoryDocId(category: (typeof DEFAULT_CATEGORIES)[number]): string {
  const slug = slugifyCategoryKey(category.name);
  return `default-${category.classification}-${category.type}-${slug}`;
}

async function seedDefaultCategoriesWithDeterministicIds(userId: string): Promise<void> {
  const batch = writeBatch(getDb());
  const categoriesRef = getCategoriesRef(userId);

  DEFAULT_CATEGORIES.forEach((category, index) => {
    const docRef = doc(categoriesRef, getDefaultCategoryDocId(category));
    batch.set(docRef, {
      ...category,
      budgetRole: category.budgetRole ?? inferBudgetRole(category),
      order: index,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();
}

function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

async function assertUniqueName(
  userId: string,
  name: string,
  currentId?: string
): Promise<void> {
  const categories = await getCategories(userId);
  const normalized = normalizeCategoryName(name);
  const duplicate = categories.find(
    (category) =>
      normalizeCategoryName(category.name) === normalized && category.id !== currentId
  );

  if (duplicate) {
    throw new Error("A category with this name already exists.");
  }
}

export async function getCategories(userId: string): Promise<Category[]> {
  const categoriesRef = getCategoriesRef(userId);
  const q = query(categoriesRef, orderBy("order", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((snapshotDoc) => ({
    id: snapshotDoc.id,
    ...snapshotDoc.data(),
  })) as Category[];
}

export async function getCategory(
  userId: string,
  categoryId: string
): Promise<Category | null> {
  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  const snapshot = await getDoc(categoryRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Category;
}

export async function createCategory(
  userId: string,
  data: CategoryFormData
): Promise<string> {
  const categoriesRef = getCategoriesRef(userId);
  const categories = await getCategories(userId);
  const maxOrder = categories.reduce((max, category) => Math.max(max, category.order), 0);
  const normalizedName = data.name.trim();

  if (!normalizedName) {
    throw new Error("Category name is required.");
  }

  await assertUniqueName(userId, normalizedName);

  const budgetAmount = Math.max(0, Math.round((data.budgetAmount || 0) * 100));
  const docRef = await addDoc(categoriesRef, {
    name: normalizedName,
    color: data.color,
    icon: data.icon,
    classification: data.classification,
    type: data.type,
    budgetRole:
      data.budgetRole ??
      inferBudgetRole({
        classification: data.classification,
        name: normalizedName,
        type: data.type,
      }),
    parentId: data.parentId || null,
    budgetAmount,
    isActive: data.isActive ?? true,
    isDefault: false,
    order: maxOrder + 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  data: Partial<CategoryFormData>
): Promise<void> {
  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  const existingCategory = await getCategory(userId, categoryId);

  if (!existingCategory) {
    throw new Error("Category not found.");
  }

  if (data.name !== undefined) {
    const normalizedName = data.name.trim();
    if (!normalizedName) {
      throw new Error("Category name is required.");
    }
    await assertUniqueName(userId, normalizedName, categoryId);
  }

  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.color !== undefined) updateData.color = data.color;
  if (data.icon !== undefined) updateData.icon = data.icon;
  if (data.classification !== undefined) updateData.classification = data.classification;
  if (data.budgetRole !== undefined) updateData.budgetRole = data.budgetRole;
  if (data.parentId !== undefined) updateData.parentId = data.parentId || null;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  if (data.budgetAmount !== undefined) {
    updateData.budgetAmount = Math.max(0, Math.round(data.budgetAmount * 100));
  }

  if (data.type !== undefined && !existingCategory.isDefault) {
    updateData.type = data.type;
  }

  await updateDoc(categoryRef, updateData);
}

export async function setCategoryActive(
  userId: string,
  categoryId: string,
  isActive: boolean
): Promise<void> {
  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  await updateDoc(categoryRef, {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

export async function reorderCategories(
  userId: string,
  reordered: CategoryReorderItem[]
): Promise<void> {
  const batch = writeBatch(getDb());

  for (const item of reordered) {
    const categoryRef = doc(getDb(), "users", userId, "categories", item.id);
    batch.update(categoryRef, {
      order: item.order,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export async function deleteCategory(
  userId: string,
  categoryId: string
): Promise<void> {
  const category = await getCategory(userId, categoryId);
  if (!category) {
    throw new Error("Category not found.");
  }
  if (category.isDefault) {
    throw new Error("Default categories cannot be deleted.");
  }

  const categoryRef = doc(getDb(), "users", userId, "categories", categoryId);
  await deleteDoc(categoryRef);
}

export async function ensureDefaultCategoriesSeeded(
  userId: string
): Promise<{ seeded: boolean }> {
  const categoriesRef = getCategoriesRef(userId);
  const snapshot = await getDocs(query(categoriesRef, limit(1)));

  if (!snapshot.empty) {
    return { seeded: false };
  }

  await seedDefaultCategoriesWithDeterministicIds(userId);
  return { seeded: true };
}

export async function seedDefaultCategories(userId: string): Promise<void> {
  await seedDefaultCategoriesWithDeterministicIds(userId);
}
