"use client";

import type { TransactionsScreenState } from "@/lib/hooks/useTransactionsScreenState";
import type { Tag } from "@/lib/types/tag";
import type { TransactionDeleteTarget } from "@/lib/utils/transactionDeleteFlow";
import { TransactionsExpandableTable } from "@/components/transactions/TransactionsExpandableTable";
import { TransactionsOverviewCard } from "@/components/transactions/TransactionsOverviewCard";
import { TransactionsToolbar } from "@/components/transactions/TransactionsToolbar";

interface TransactionsTabContentProps {
  onDeleteTransaction: (target: TransactionDeleteTarget) => void;
  state: TransactionsScreenState;
  tagsById: Map<string, Tag>;
}

export function TransactionsTabContent({
  onDeleteTransaction,
  state,
  tagsById,
}: TransactionsTabContentProps) {
  const activeFilterCount =
    (state.filterType ? 1 : 0) + (state.filterCategories.length > 0 ? 1 : 0);
  const loading = state.loading || state.categoriesLoading;

  return (
    <div className="min-w-0 space-y-5">
      <div data-tour="transactions-overview">
        <TransactionsOverviewCard
          loading={loading}
          monthOptions={state.monthOptions}
          onMonthChange={state.setSelectedMonthKey}
          overviewSegments={state.overviewSegments}
          selectedMonthKey={state.selectedMonthKey}
          summary={state.summary}
        />
      </div>

      <div data-tour="transactions-toolbar">
        <TransactionsToolbar
          activeFilterCount={activeFilterCount}
          categories={state.categories}
          filterCategories={state.filterCategories}
          filterType={state.filterType}
          onClearFilters={state.clearFilters}
          onSearchChange={state.setSearch}
          onToggleCategory={state.toggleCategoryFilter}
          onTypeChange={state.setFilterType}
          search={state.search}
        />
      </div>

      <div data-tour="transactions-table">
        <TransactionsExpandableTable
          filteredTransactions={state.filteredTransactions}
          loading={loading}
          onDeleteTransaction={onDeleteTransaction}
          tagsById={tagsById}
          transactions={state.transactions}
        />
      </div>
    </div>
  );
}
