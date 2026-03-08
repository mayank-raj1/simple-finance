"use client";

import { Category } from "@/lib/types/category";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { Input } from "@/components/ui/input";
import {
  DARK_CARD_SURFACE,
  getAccessibleAccentStyles,
} from "@/lib/utils/colorContrast";

interface CategoryItemProps {
  category: Category;
  onEdit?: (category: Category) => void;
  onDelete?: (id: string) => void;
  onToggleActive?: (id: string, isActive: boolean) => void;
  onBudgetAmountCommit?: (id: string, budgetAmount: number) => void | Promise<void>;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragOver?: (id: string) => void;
  onDrop?: () => void;
  compact?: boolean;
}

export function CategoryItem({
  category,
  onEdit,
  onDelete,
  onToggleActive,
  onBudgetAmountCommit,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  compact = false,
}: CategoryItemProps) {
  const accent = getAccessibleAccentStyles(category.color, DARK_CARD_SURFACE);
  const canDelete = !category.isDefault && onDelete;
  const handleBudgetCommit = async (draft: string, input?: HTMLInputElement) => {
    if (!onBudgetAmountCommit) return;
    const parsed = Number.parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      if (input) input.value = (category.budgetAmount / 100).toFixed(2);
      return;
    }

    const normalized = Math.max(0, Math.round(parsed * 100) / 100);
    const current = Math.round(category.budgetAmount) / 100;
    if (input) input.value = normalized.toFixed(2);
    if (normalized === current) return;
    try {
      await onBudgetAmountCommit(category.id, normalized);
    } catch {
      if (input) input.value = (category.budgetAmount / 100).toFixed(2);
    }
  };

  return (
    <div
      draggable={draggable && !compact}
      onDragStart={() => !compact && onDragStart?.(category.id)}
      onDragOver={(event) => {
        if (!draggable || compact) return;
        event.preventDefault();
        onDragOver?.(category.id);
      }}
      onDrop={() => !compact && onDrop?.()}
      className="flex items-center gap-3 rounded-lg border p-3"
    >
      {draggable && !compact && (
        <button
          type="button"
          className="cursor-grab text-muted-foreground"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      <div
        className="flex h-8 w-8 items-center justify-center rounded-md border text-xs font-semibold"
        style={{
          backgroundColor: accent.backgroundColor,
          borderColor: accent.borderColor,
          color: accent.color,
        }}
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
        {!compact && (
          <div className="mt-2 flex items-center gap-2">
            <label htmlFor={`budget-${category.id}`} className="text-xs text-muted-foreground">
              Inline budget
            </label>
            <Input
              key={`${category.id}-${category.budgetAmount}`}
              id={`budget-${category.id}`}
              type="number"
              step="0.01"
              min="0"
              defaultValue={(category.budgetAmount / 100).toFixed(2)}
              onBlur={async (event) => {
                const input = event.target;
                const draft = input.value;
                await handleBudgetCommit(draft, input);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const input = event.target as HTMLInputElement;
                  const draft = input.value;
                  void handleBudgetCommit(draft, input);
                }
                if (event.key === "Escape") {
                  const nextValue = (category.budgetAmount / 100).toFixed(2);
                  (event.target as HTMLInputElement).value = nextValue;
                }
              }}
              className="h-7 w-28 text-xs"
            />
          </div>
        )}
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
          className={!canDelete ? "opacity-40" : "text-danger hover:bg-red-950"}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
