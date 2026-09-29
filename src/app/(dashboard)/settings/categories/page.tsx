"use client";

import { useMemo, useState } from "react";
import { useCategories } from "@/lib/hooks/useCategories";
import { Category, CategoryFormData, CategoryType } from "@/lib/types/category";
import { PageHeader } from "@/components/shared/PageHeader";
import { CategoryForm } from "@/components/categories/CategoryForm";
import { CategoryTypeGroup } from "@/components/categories/CategoryTypeGroup";
import { toast } from "sonner";

const GROUPS: Array<{ type: CategoryType; title: string }> = [
  { type: "fixed", title: "Fixed Expenses" },
  { type: "variable", title: "Variable Expenses" },
  { type: "financial", title: "Financial" },
  { type: "income", title: "Income" },
  { type: "other", title: "Other" },
];

const TYPE_ORDER_BASE: Record<CategoryType, number> = {
  fixed: 1000,
  variable: 2000,
  financial: 3000,
  income: 4000,
  other: 5000,
};

export default function CategorySettingsPage() {
  const {
    categories,
    loading,
    addCategory,
    editCategory,
    removeCategory,
    toggleActive,
    reorder,
  } = useCategories();
  const [formOpen, setFormOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<CategoryType>("variable");
  const [editing, setEditing] = useState<Category | null>(null);

  const existingNames = useMemo(() => categories.map((category) => category.name), [categories]);

  const byType = useMemo(() => {
    return GROUPS.reduce<Record<CategoryType, Category[]>>((acc, group) => {
      acc[group.type] = categories.filter((category) => category.type === group.type);
      return acc;
    }, {} as Record<CategoryType, Category[]>);
  }, [categories]);

  const openCreate = (type: CategoryType) => {
    setEditing(null);
    setSelectedType(type);
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setSelectedType(category.type);
    setFormOpen(true);
  };

  const handleSubmit = async (data: CategoryFormData) => {
    const payload: CategoryFormData = {
      ...data,
      type: editing ? editing.type : data.type,
      classification: (editing ? editing.type : data.type) === "income" ? "income" : "expense",
    };

    if (editing) {
      await editCategory(editing.id, payload);
      toast.success("Category updated.");
      return;
    }

    await addCategory(payload);
    toast.success("Category created.");
  };

  const handleDelete = async (categoryId: string) => {
    const confirmed = window.confirm(
      "Delete this custom category?\n\nIf it is used by existing transactions, those transactions will remain and may need manual reassignment."
    );
    if (!confirmed) return;
    try {
      await removeCategory(categoryId);
      toast.success("Category deleted.");
    } catch (error) {
      toast.error("Failed to delete category.");
    }
  };

  const handleInlineBudgetUpdate = async (categoryId: string, budgetAmount: number) => {
    try {
      await editCategory(categoryId, { budgetAmount });
      toast.success("Budget amount updated.");
    } catch (error) {
      toast.error("Failed to update budget amount.");
      throw error;
    }
  };

  const handleReorder = async (type: CategoryType, orderedIds: string[]) => {
    const reorderPayload = orderedIds.map((id, index) => ({
      id,
      order: TYPE_ORDER_BASE[type] + index,
    }));
    try {
      await reorder(reorderPayload);
      toast.success("Order updated.");
    } catch (error) {
      toast.error("Failed to reorder categories.");
    }
  };

  const initialFormData: Partial<CategoryFormData> | undefined = editing
    ? {
        name: editing.name,
        color: editing.color,
        icon: editing.icon,
        type: editing.type,
        classification: editing.classification,
        budgetRole: editing.budgetRole,
        budgetAmount: editing.budgetAmount / 100,
        isActive: editing.isActive,
      }
    : {
        type: selectedType,
        classification: selectedType === "income" ? "income" : "expense",
        budgetRole: selectedType === "income" ? "income" : "want",
        budgetAmount: 0,
      };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Category Settings" description="Manage categories and budgets" />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 rounded-full border-b-2 border-primary animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Settings"
        description="Create, reorder, and manage your category budgets"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {GROUPS.map((group) => (
          <CategoryTypeGroup
            key={group.type}
            title={group.title}
            type={group.type}
            categories={byType[group.type] || []}
            onAdd={openCreate}
            onEdit={openEdit}
            onDelete={handleDelete}
            onToggleActive={(id, isActive) => toggleActive(id, isActive)}
            onBudgetAmountCommit={handleInlineBudgetUpdate}
            onReorder={(orderedIds) => handleReorder(group.type, orderedIds)}
          />
        ))}
      </div>

      <CategoryForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={initialFormData}
        onSubmit={handleSubmit}
        existingNames={existingNames}
      />
    </div>
  );
}
