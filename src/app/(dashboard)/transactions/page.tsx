"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Plus, Search, Filter, ArrowLeftRight, Upload } from "lucide-react";
import Link from "next/link";
import { useTransactions, useMonthlyTotals } from "@/lib/hooks/useTransactions";
import { useSpendingByCategory } from "@/lib/hooks/useSpendingByCategory";
import { useCategories } from "@/lib/hooks/useCategories";
import { TransactionList } from "@/components/transactions/TransactionList";
import { SummarySparklineCards } from "@/components/transactions/SummarySparklineCards";
import { CategoryPercentageBar } from "@/components/transactions/CategoryPercentageBar";
import { MonthNavigator } from "@/components/shared/MonthNavigator";
import { EmptyState } from "@/components/shared/EmptyState";
import { TransactionCategoryManagerSheet } from "@/components/transactions/TransactionCategoryManagerSheet";
import { TransactionFilters } from "@/lib/types/transaction";
import { toast } from "sonner";

export default function TransactionsPage() {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  // Filter state
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [filterType, setFilterType] = useState<"income" | "expense" | null>(null);

  // Build date range for the selected month
  const filters: TransactionFilters = useMemo(() => {
    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);
    return {
      startDate,
      endDate,
      ...(filterType ? { type: filterType } : {}),
      ...(filterCategories.length === 1 ? { categoryId: filterCategories[0] } : {}),
    };
  }, [selectedYear, selectedMonth, filterType, filterCategories]);

  const { transactions, loading, removeTransaction } = useTransactions(filters);
  const { totals, loading: totalsLoading } = useMonthlyTotals(selectedYear, selectedMonth);
  const { categories: spendingCategories, loading: spendingLoading } = useSpendingByCategory(selectedYear, selectedMonth);
  const { categories: allCategories } = useCategories();

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) return;
    try {
      await removeTransaction(id);
      toast.success("Transaction deleted");
    } catch {
      toast.error("Failed to delete transaction");
    }
  };

  const handleMonthChange = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  };

  // Filter transactions by search + category filter (for multi-category)
  const filteredTransactions = useMemo(() => {
    let txs = transactions;

    if (search) {
      txs = txs.filter((tx) =>
        tx.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Client-side multi-category filter (Firestore only supports single value in `where`)
    if (filterCategories.length > 1) {
      txs = txs.filter(
        (tx) => tx.categoryId && filterCategories.includes(tx.categoryId)
      );
    }

    return txs;
  }, [transactions, search, filterCategories]);

  const toggleCategoryFilter = (categoryId: string) => {
    setFilterCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const activeFilterCount =
    (filterType ? 1 : 0) + (filterCategories.length > 0 ? 1 : 0);

  if (loading && totalsLoading) {
    return (
      <div className="space-y-6">
        {/* Loading skeleton */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-8 w-40 animate-pulse rounded bg-gray-800" />
          <div className="flex gap-2">
            <div className="h-9 w-24 animate-pulse rounded bg-gray-800" />
            <div className="h-9 w-36 animate-pulse rounded bg-gray-800" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-16 animate-pulse rounded bg-gray-800" />
              <div className="h-8 w-32 animate-pulse rounded bg-gray-800" />
            </div>
          ))}
        </div>
        <div className="h-8 w-full animate-pulse rounded-full bg-gray-800" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top bar: Month Navigator + Actions */}
      <div className="flex flex-col gap-3">
        <MonthNavigator
          year={selectedYear}
          month={selectedMonth}
          onMonthChange={handleMonthChange}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button asChild variant="outline" size="sm">
            <Link href="/transactions/import">
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/transactions/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Transaction
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Sparkline Cards */}
      <SummarySparklineCards
        income={totals.income}
        expenses={totals.expenses}
        net={totals.net}
        loading={totalsLoading}
      />

      {/* Category Percentage Bar */}
      <CategoryPercentageBar
        categories={spendingCategories}
        loading={spendingLoading}
      />

      {/* Recent Transactions Section */}
      <div>
        {/* Section header — outside the card */}
        <div className="mb-4 flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-primary">
            Recent Transactions
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* Filter popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="relative h-10 w-10 self-start"
                >
                  <Filter className="h-4 w-4" />
                  {activeFilterCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-blue-500 text-[10px] font-medium text-white flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-4 space-y-4">
                {/* Type filter */}
                <div>
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                    Type
                  </p>
                  <div className="flex gap-2">
                    {(["income", "expense"] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() =>
                          setFilterType((prev) => (prev === type ? null : type))
                        }
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${filterType === type
                            ? "bg-container shadow-border-xs text-primary"
                            : "text-gray-400 hover:text-primary hover:bg-container-inset"
                          }`}
                      >
                        {type === "income" ? "Income" : "Expense"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Category filter */}
                <div>
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                    Categories
                  </p>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {allCategories
                      .filter((c) => c.isActive)
                      .slice(0, 15)
                      .map((cat) => (
                        <label
                          key={cat.id}
                          className="flex items-center gap-2 text-sm cursor-pointer hover:bg-container-inset rounded px-1 py-0.5 transition-colors"
                        >
                          <Checkbox
                            checked={filterCategories.includes(cat.id)}
                            onCheckedChange={() => toggleCategoryFilter(cat.id)}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="text-primary truncate">
                            {cat.name}
                          </span>
                        </label>
                      ))}
                  </div>
                </div>

                {/* Clear filters */}
                {activeFilterCount > 0 && (
                  <button
                    onClick={() => {
                      setFilterType(null);
                      setFilterCategories([]);
                    }}
                    className="w-full text-xs text-gray-400 hover:text-primary text-center py-1 transition-colors"
                  >
                    Clear all filters
                  </button>
                )}
              </PopoverContent>
            </Popover>

            {/* Search */}
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search..."
                className="h-10 w-full bg-transparent pl-9 text-sm sm:w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Transaction list — inside a card */}
        <div className="bg-container rounded-xl shadow-border-xs">
          <div className="p-4 sm:p-6">
            {transactions.length === 0 ? (
              <EmptyState
                icon={ArrowLeftRight}
                title="No transactions yet"
                description="Add your first transaction to start tracking your spending"
                action={{
                  label: "Add Transaction",
                  href: "/transactions/new",
                }}
              />
            ) : filteredTransactions.length === 0 ? (
              <p className="text-center text-gray-400 py-8">
                No transactions match your search
              </p>
            ) : (
              <TransactionList
                transactions={filteredTransactions}
                onDelete={handleDelete}
              />
            )}
          </div>
        </div>
      </div>

      <TransactionCategoryManagerSheet
        open={categoryManagerOpen}
        onOpenChange={setCategoryManagerOpen}
      />
    </div>
  );
}
