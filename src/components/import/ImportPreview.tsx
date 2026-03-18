"use client";

import { useMemo, useState } from "react";
import { ParsedTransaction } from "@/lib/types/import";
import { Category } from "@/lib/types/category";
import { ImportRow } from "./ImportRow";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Loader2, Repeat, Trash2, AlertTriangle, CalendarIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import {
  getImportDecisionSourceLabel,
  summarizeImportDecisions,
} from "@/lib/utils/importTransparency";
import { hasBlockingParsedTransactionIssues } from "@/lib/utils/parsedTransactionReview";

interface ImportPreviewProps {
  transactions: ParsedTransaction[];
  categories: Category[];
  onUpdate: (id: string, updates: Partial<ParsedTransaction>) => void;
  onRemove: (id: string) => void;
  onApplyMerchantToAll: (id: string) => void;
  onImport: () => void;
  onCancel: () => void;
  loading: boolean;
}

const PAGE_SIZE = 100;
const TIER_ORDER: Record<string, number> = {
  green: 0,
  yellow: 1,
  red: 2,
};

function getTierBadge(tier: ParsedTransaction["categorizationTier"]) {
  if (tier === "green") {
    return <Badge className="bg-green-600 hover:bg-green-600">Green</Badge>;
  }
  if (tier === "yellow") {
    return <Badge className="bg-amber-500 hover:bg-amber-500">Yellow</Badge>;
  }
  return <Badge variant="destructive">Red</Badge>;
}

export function ImportPreview({
  transactions,
  categories,
  onUpdate,
  onRemove,
  onApplyMerchantToAll,
  onImport,
  onCancel,
  loading,
}: ImportPreviewProps) {
  const [page, setPage] = useState(0);
  const [bulkCategoryId, setBulkCategoryId] = useState<string>("none");

  const sortedTransactions = useMemo(() => {
    return transactions.slice().sort((a, b) => {
      const aTier = TIER_ORDER[a.categorizationTier || "red"] ?? 2;
      const bTier = TIER_ORDER[b.categorizationTier || "red"] ?? 2;
      if (aTier !== bTier) return aTier - bTier;
      const aTime = Number.isNaN(a.date.getTime()) ? 0 : a.date.getTime();
      const bTime = Number.isNaN(b.date.getTime()) ? 0 : b.date.getTime();
      return aTime - bTime;
    });
  }, [transactions]);

  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageStart = safePage * PAGE_SIZE;
  const pageEnd = pageStart + PAGE_SIZE;
  const visibleTransactions = sortedTransactions.slice(pageStart, pageEnd);

  const selectedTransactions = transactions.filter((transaction) => transaction.selected);
  const selectedCount = selectedTransactions.length;
  const decisionSummary = summarizeImportDecisions(transactions);

  const totalIncome = selectedTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);

  const totalExpense = selectedTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const tierCounts = transactions.reduce(
    (acc, transaction) => {
      const tier = transaction.categorizationTier || "red";
      acc[tier] = (acc[tier] || 0) + 1;
      return acc;
    },
    { green: 0, yellow: 0, red: 0 } as Record<string, number>
  );

  const allSelected = transactions.length > 0 && transactions.every((transaction) => transaction.selected);
  const someSelected = transactions.some((transaction) => transaction.selected);
  const categorySourceHighlights = ([
    "memory",
    "ai",
    "default",
    "rule",
    "manual",
    "none",
  ] as const)
    .map((source) => ({
      source,
      count: decisionSummary.categorySourceCounts[source],
    }))
    .filter((item) => item.count > 0);

  const handleSelectAll = (selected: boolean) => {
    transactions.forEach((transaction) => {
      if (selected && hasBlockingParsedTransactionIssues(transaction.reviewIssues)) {
        return;
      }
      onUpdate(transaction.id, { selected });
    });
  };

  const handleAcceptAllGreen = () => {
    transactions.forEach((transaction) => {
      const isGreen = (transaction.categorizationTier || "red") === "green";
      onUpdate(transaction.id, {
        selected: isGreen && !hasBlockingParsedTransactionIssues(transaction.reviewIssues),
      });
    });
  };

  const handleBulkCategoryAssign = () => {
    if (bulkCategoryId === "none") return;

    transactions.forEach((transaction) => {
      if (!transaction.selected) return;
      onUpdate(transaction.id, {
        categoryId: bulkCategoryId,
        ruleApplied: false,
      });
    });
  };

  const getCategoryOptions = (transaction: ParsedTransaction) =>
    categories.filter(
      (category) => category.classification === transaction.type && category.isActive
    );

  const getCategoryName = (categoryId?: string) =>
    categories.find((category) => category.id === categoryId)?.name || "No category";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Review Transactions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 rounded-xl border border-white/10 bg-surface-inset p-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <span className="text-sm text-secondary">Selected: </span>
                <span className="font-semibold text-primary">
                  {selectedCount} of {transactions.length}
                </span>
              </div>
              <div className="h-4 w-px bg-gray-500" />
              <div className="text-sm text-green-400">
                Income: ${(totalIncome / 100).toFixed(2)}
              </div>
              <div className="text-sm text-red-400">
                Expenses: ${(totalExpense / 100).toFixed(2)}
              </div>
              <div className="text-sm text-green-500">Green: {tierCounts.green}</div>
              <div className="text-sm text-amber-500">Yellow: {tierCounts.yellow}</div>
              <div className="text-sm text-red-500">Red: {tierCounts.red}</div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-100">
                Needs attention: {decisionSummary.needsAttention}
              </span>
              <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-sky-100">
                Renamed merchants: {decisionSummary.renamedMerchants}
              </span>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-100">
                Rule overrides: {decisionSummary.ruleOverrides}
              </span>
              <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-1 text-fuchsia-100">
                Manual changes: {decisionSummary.manualOverrides}
              </span>
              <span className="rounded-full border border-slate-400/30 bg-slate-500/10 px-3 py-1 text-slate-200">
                Uncategorized: {decisionSummary.uncategorized}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {categorySourceHighlights.map((item) => (
              <span
                key={item.source}
                className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-slate-200"
              >
                {getImportDecisionSourceLabel(item.source)}: {item.count}
              </span>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSelectAll(!allSelected)}
              disabled={loading}
            >
              {allSelected ? "Deselect All" : "Accept All"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleAcceptAllGreen} disabled={loading}>
              Accept All Green
            </Button>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={bulkCategoryId} onValueChange={setBulkCategoryId}>
                <SelectTrigger className="h-8 w-full sm:w-[220px]">
                  <SelectValue placeholder="Bulk category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Bulk category assignment</SelectItem>
                  {categories
                    .filter((category) => category.isActive)
                    .map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" onClick={handleBulkCategoryAssign}>
                Apply to Selected
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-3 md:hidden">
          {visibleTransactions.map((transaction) => {
            const finalSource = transaction.categoryDecision?.finalSource || "none";
            const hasBlockingIssues = hasBlockingParsedTransactionIssues(transaction.reviewIssues);

            return (
              <div
                key={transaction.id}
                className="rounded-2xl border border-white/8 bg-white/[0.03] p-4"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={transaction.selected}
                      onChange={(event) =>
                        onUpdate(transaction.id, { selected: event.target.checked })
                      }
                      disabled={hasBlockingIssues}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">
                        {transaction.cleanedMerchant || transaction.name}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {Number.isNaN(transaction.date.getTime())
                          ? "Date required"
                          : format(transaction.date, "MMM dd, yyyy")}
                      </p>
                    </div>
                  </label>
                  <p className="text-sm font-semibold text-primary tabular-nums">
                    ${(Math.abs(transaction.amount) / 100).toFixed(2)}
                  </p>
                </div>

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {getTierBadge(transaction.categoryDecision?.finalTier || transaction.categorizationTier)}
                  <Badge variant="outline">
                    {transaction.type === "income" ? "Income" : "Expense"}
                  </Badge>
                  <Badge variant="outline">
                    {getImportDecisionSourceLabel(finalSource)}
                  </Badge>
                </div>

                {(transaction.reviewIssues || []).length > 0 && (
                  <div className="mb-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2">
                    <div className="mb-1 flex items-center gap-2 text-xs text-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {hasBlockingIssues ? "Needs fixes before import" : "Review notes"}
                    </div>
                    <div className="space-y-1">
                      {(transaction.reviewIssues || []).slice(0, 2).map((issue, index) => (
                        <p
                          key={`${issue.field}-${index}`}
                          className={`text-xs ${issue.severity === "error" ? "text-red-300" : "text-amber-200"}`}
                        >
                          {issue.message}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                    Category
                  </p>
                  <p className="mt-1 text-sm text-primary">
                    {getCategoryName(transaction.categoryId)}
                  </p>
                </div>

                <Select
                  value={transaction.categoryId || "none"}
                  onValueChange={(value) =>
                    onUpdate(transaction.id, {
                      categoryId: value === "none" ? undefined : value,
                      ruleApplied: false,
                    })
                  }
                >
                  <SelectTrigger className="mb-3 w-full">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {getCategoryOptions(transaction).map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="mb-3 grid grid-cols-2 gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="justify-start">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {Number.isNaN(transaction.date.getTime())
                          ? "Set date"
                          : format(transaction.date, "MMM dd")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={transaction.date}
                        onSelect={(date) => date && onUpdate(transaction.id, { date })}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <Select
                    value={transaction.type}
                    onValueChange={(value) =>
                      onUpdate(transaction.id, {
                        type: value as "income" | "expense",
                        amount:
                          value === "income"
                            ? -Math.abs(transaction.amount)
                            : Math.abs(transaction.amount),
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">Income</SelectItem>
                      <SelectItem value="expense">Expense</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onApplyMerchantToAll(transaction.id)}
                  >
                    <Repeat className="mr-2 h-3.5 w-3.5" />
                    Apply All
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onRemove(transaction.id)}
                    className="text-red-300 hover:text-red-200"
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead className="bg-surface-inset">
              <tr>
                <th className="py-3 px-4 text-left">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(input) => {
                      if (input) {
                        input.indeterminate = someSelected && !allSelected;
                      }
                    }}
                    onChange={(event) => handleSelectAll(event.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">Date</th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">Merchant</th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">Amount</th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">Type</th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">Confidence / Category</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.map((transaction) => (
                <ImportRow
                  key={transaction.id}
                  transaction={transaction}
                  categories={categories}
                  onUpdate={onUpdate}
                  onRemove={onRemove}
                  onApplyMerchantToAll={onApplyMerchantToAll}
                />
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">
              Showing {pageStart + 1}-{Math.min(pageEnd, sortedTransactions.length)} of {sortedTransactions.length}
            </p>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage === 0}
                onClick={() => setPage((prev) => Math.max(0, prev - 1))}
              >
                Previous
              </Button>
              <span className="text-muted-foreground">
                Page {safePage + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((prev) => Math.min(totalPages - 1, prev + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={onCancel} disabled={loading} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button onClick={onImport} disabled={selectedCount === 0 || loading} className="w-full sm:w-auto">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Importing...
              </>
            ) : (
              `Import ${selectedCount} Transaction${selectedCount !== 1 ? "s" : ""}`
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
