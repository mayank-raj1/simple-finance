"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getCategories,
  createCategory,
  deleteCategory,
  reorderCategories,
  setCategoryActive,
  ensureDefaultCategoriesSeeded,
} from "@/lib/services/categoryService";
import {
  updateCategoryAndSyncTransactions,
  type CategoryEditSyncResult,
} from "@/lib/services/categoryManagementService";
import { Category, CategoryFormData, CategoryReorderItem } from "@/lib/types/category";

export function useCategories() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchCategories = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      await ensureDefaultCategoriesSeeded(user.uid);
      const data = await getCategories(user.uid);
      setCategories(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const addCategory = async (data: CategoryFormData) => {
    if (!user) throw new Error("Not authenticated");
    const categoryId = await createCategory(user.uid, data);
    await fetchCategories();
    return categoryId;
  };

  const editCategory = async (
    id: string,
    data: Partial<CategoryFormData>
  ): Promise<CategoryEditSyncResult> => {
    if (!user) throw new Error("Not authenticated");
    const result = await updateCategoryAndSyncTransactions(user.uid, id, data);
    await fetchCategories();
    return result;
  };

  const removeCategory = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteCategory(user.uid, id);
    await fetchCategories();
  };

  const reorder = async (items: CategoryReorderItem[]) => {
    if (!user) throw new Error("Not authenticated");
    await reorderCategories(user.uid, items);
    await fetchCategories();
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    if (!user) throw new Error("Not authenticated");
    await setCategoryActive(user.uid, id, isActive);
    await fetchCategories();
  };

  // Group categories by classification
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.classification === "income"),
    [categories]
  );
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.classification === "expense"),
    [categories]
  );
  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories]
  );

  // Group by type
  const fixedCategories = useMemo(
    () => categories.filter((c) => c.type === "fixed"),
    [categories]
  );
  const variableCategories = useMemo(
    () => categories.filter((c) => c.type === "variable"),
    [categories]
  );
  const financialCategories = useMemo(
    () => categories.filter((c) => c.type === "financial"),
    [categories]
  );

  return {
    categories,
    activeCategories,
    incomeCategories,
    expenseCategories,
    fixedCategories,
    variableCategories,
    financialCategories,
    loading,
    error,
    refetch: fetchCategories,
    addCategory,
    editCategory,
    removeCategory,
    reorder,
    toggleActive,
  };
}
