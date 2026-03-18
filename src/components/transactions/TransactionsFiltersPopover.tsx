"use client";

import { Filter } from "lucide-react";
import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface TransactionsFiltersPopoverProps {
  activeFilterCount: number;
  categories: Category[];
  filterCategories: string[];
  filterType: Transaction["type"] | null;
  onClearFilters: () => void;
  onToggleCategory: (categoryId: string) => void;
  onTypeChange: (type: Transaction["type"] | null) => void;
}

export function TransactionsFiltersPopover({
  activeFilterCount,
  categories,
  filterCategories,
  filterType,
  onClearFilters,
  onToggleCategory,
  onTypeChange,
}: TransactionsFiltersPopoverProps) {
  const activeCategories = categories.filter((category) => category.isActive);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="dashboard-pill-icon"
          className="relative h-9 w-9 text-slate-500"
        >
          <Filter className="h-3.5 w-3.5" />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-medium text-black">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 space-y-4 rounded-2xl border border-white/[0.08] bg-[#0b0d10] p-4 text-white"
      >
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-gray-400">
            Type
          </p>
          <div className="flex gap-2">
            {(["income", "expense"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() =>
                  onTypeChange(filterType === type ? null : type)
                }
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                  filterType === type
                    ? "bg-white/[0.10] text-white"
                    : "border border-white/[0.06] text-gray-400 hover:bg-white/[0.04] hover:text-white"
                )}
              >
                {type === "income" ? "Income" : "Expense"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-gray-400">
            Categories
          </p>
          <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {activeCategories.length === 0 ? (
              <p className="text-sm text-gray-500">No active categories yet.</p>
            ) : (
              activeCategories.map((category) => (
                <label
                  key={category.id}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-white/[0.04]"
                >
                  <Checkbox
                    checked={filterCategories.includes(category.id)}
                    onCheckedChange={() => onToggleCategory(category.id)}
                  />
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="truncate text-primary">{category.name}</span>
                </label>
              ))
            )}
          </div>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onClearFilters}
            className="w-full py-1 text-center text-xs text-gray-400 transition-colors hover:text-primary"
          >
            Clear all filters
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
