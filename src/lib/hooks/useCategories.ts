"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "@/lib/services/categoryService";
import { Category, CategoryFormData } from "@/lib/types/category";

export function useCategories() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchCategories = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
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
    await createCategory(user.uid, data);
    await fetchCategories();
  };

  const editCategory = async (id: string, data: Partial<CategoryFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateCategory(user.uid, id, data);
    await fetchCategories();
  };

  const removeCategory = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteCategory(user.uid, id);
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
  };
}
