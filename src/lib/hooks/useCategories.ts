"use client";

import { useState, useEffect, useCallback } from "react";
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
  const incomeCategories = categories.filter((c) => c.classification === "income");
  const expenseCategories = categories.filter((c) => c.classification === "expense");

  return {
    categories,
    incomeCategories,
    expenseCategories,
    loading,
    error,
    refetch: fetchCategories,
    addCategory,
    editCategory,
    removeCategory,
  };
}
