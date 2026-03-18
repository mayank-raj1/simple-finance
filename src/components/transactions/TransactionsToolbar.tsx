"use client";

import type { Category } from "@/lib/types/category";
import type { Transaction } from "@/lib/types/transaction";
import { TransactionsFiltersPopover } from "@/components/transactions/TransactionsFiltersPopover";
import { TransactionsSearchInput } from "@/components/transactions/TransactionsSearchInput";
import { DashboardToolbar } from "@/components/design-system";

interface TransactionsToolbarProps {
  activeFilterCount: number;
  categories: Category[];
  filterCategories: string[];
  filterType: Transaction["type"] | null;
  onClearFilters: () => void;
  onSearchChange: (value: string) => void;
  onToggleCategory: (categoryId: string) => void;
  onTypeChange: (type: Transaction["type"] | null) => void;
  search: string;
}

export function TransactionsToolbar({
  activeFilterCount,
  categories,
  filterCategories,
  filterType,
  onClearFilters,
  onSearchChange,
  onToggleCategory,
  onTypeChange,
  search,
}: TransactionsToolbarProps) {
  return (
    <DashboardToolbar className="min-w-0 gap-2 sm:justify-start">
      <TransactionsSearchInput
        value={search}
        onChange={onSearchChange}
        className="min-w-0 flex-1"
      />
      <TransactionsFiltersPopover
        activeFilterCount={activeFilterCount}
        categories={categories}
        filterCategories={filterCategories}
        filterType={filterType}
        onClearFilters={onClearFilters}
        onToggleCategory={onToggleCategory}
        onTypeChange={onTypeChange}
      />
    </DashboardToolbar>
  );
}
