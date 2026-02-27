"use client";

import { Category } from "@/lib/types/category";
import { CategoryItem } from "./CategoryItem";

interface CategoryListProps {
  categories: Category[];
  onEdit?: (category: Category) => void;
  onDelete?: (id: string) => void;
  onToggleActive?: (id: string, isActive: boolean) => void;
  onBudgetAmountCommit?: (id: string, budgetAmount: number) => void | Promise<void>;
  onDragStart?: (id: string) => void;
  onDragOver?: (id: string) => void;
  onDrop?: () => void;
  compact?: boolean;
}

export function CategoryList({
  categories,
  onEdit,
  onDelete,
  onToggleActive,
  onBudgetAmountCommit,
  onDragStart,
  onDragOver,
  onDrop,
  compact = false,
}: CategoryListProps) {
  if (categories.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No categories in this group</p>;
  }

  return (
    <div className="space-y-2">
      {categories.map((category) => (
        <CategoryItem
          key={category.id}
          category={category}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleActive={onToggleActive}
          onBudgetAmountCommit={onBudgetAmountCommit}
          draggable={!compact}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDrop={onDrop}
          compact={compact}
        />
      ))}
    </div>
  );
}
