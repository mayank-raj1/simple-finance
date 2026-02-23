"use client";

import { useMemo, useState } from "react";
import { Category, CategoryType } from "@/lib/types/category";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CategoryList } from "./CategoryList";

interface CategoryTypeGroupProps {
  title: string;
  type: CategoryType;
  categories: Category[];
  onAdd: (type: CategoryType) => void;
  onEdit: (category: Category) => void;
  onDelete: (id: string) => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onBudgetAmountCommit: (id: string, budgetAmount: number) => Promise<void>;
  onReorder: (orderedIds: string[]) => Promise<void>;
}

export function CategoryTypeGroup({
  title,
  type,
  categories,
  onAdd,
  onEdit,
  onDelete,
  onToggleActive,
  onBudgetAmountCommit,
  onReorder,
}: CategoryTypeGroupProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const ordered = useMemo(() => categories.slice().sort((a, b) => a.order - b.order), [categories]);

  const commitReorder = async () => {
    if (!draggingId || !hoverId || draggingId === hoverId) {
      setDraggingId(null);
      setHoverId(null);
      return;
    }

    const next = ordered.map((category) => category.id);
    const from = next.indexOf(draggingId);
    const to = next.indexOf(hoverId);

    if (from === -1 || to === -1) {
      setDraggingId(null);
      setHoverId(null);
      return;
    }

    next.splice(from, 1);
    next.splice(to, 0, draggingId);

    await onReorder(next);
    setDraggingId(null);
    setHoverId(null);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>{title}</CardTitle>
        <Button size="sm" onClick={() => onAdd(type)}>
          <Plus className="mr-2 h-4 w-4" />
          Add
        </Button>
      </CardHeader>
      <CardContent>
        <CategoryList
          categories={ordered}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleActive={onToggleActive}
          onBudgetAmountCommit={onBudgetAmountCommit}
          onDragStart={setDraggingId}
          onDragOver={setHoverId}
          onDrop={commitReorder}
        />
      </CardContent>
    </Card>
  );
}
