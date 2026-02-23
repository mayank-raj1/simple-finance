"use client";

import { Category } from "@/lib/types/category";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";

interface CategoryItemProps {
  category: Category;
  onEdit?: (category: Category) => void;
  onDelete?: (id: string) => void;
  onToggleActive?: (id: string, isActive: boolean) => void;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragOver?: (id: string) => void;
  onDrop?: () => void;
}

export function CategoryItem({
  category,
  onEdit,
  onDelete,
  onToggleActive,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
}: CategoryItemProps) {
  const canDelete = !category.isDefault && onDelete;

  return (
    <div
      draggable={draggable}
      onDragStart={() => onDragStart?.(category.id)}
      onDragOver={(event) => {
        event.preventDefault();
        onDragOver?.(category.id);
      }}
      onDrop={() => onDrop?.()}
      className="flex items-center gap-3 rounded-lg border p-3"
    >
      <button
        type="button"
        className="cursor-grab text-muted-foreground"
        aria-label="Drag to reorder"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div
        className="flex h-8 w-8 items-center justify-center rounded-md text-xs font-semibold"
        style={{ backgroundColor: `${category.color}20`, color: category.color }}
      >
        {category.icon.slice(0, 2).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-medium">{category.name}</p>
          {category.isDefault && <Badge variant="outline">Default</Badge>}
          <Badge variant="secondary">{category.type}</Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Budget:</span>
          <MoneyDisplay amount={category.budgetAmount} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={category.isActive}
          onCheckedChange={(checked) => onToggleActive?.(category.id, checked)}
        />

        {onEdit && (
          <Button variant="ghost" size="icon" onClick={() => onEdit(category)}>
            <Pencil className="h-4 w-4" />
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={() => canDelete && onDelete(category.id)}
          disabled={!canDelete}
          className={!canDelete ? "opacity-40" : "text-red-600 hover:text-red-700"}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
