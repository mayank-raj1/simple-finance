"use client";

import { useMemo, useState } from "react";
import { ParsedTransaction } from "@/lib/types/import";
import { Category } from "@/lib/types/category";
import { ImportRow } from "./ImportRow";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
      return a.date.getTime() - b.date.getTime();
    });
  }, [transactions]);

  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageStart = safePage * PAGE_SIZE;
  const pageEnd = pageStart + PAGE_SIZE;
  const visibleTransactions = sortedTransactions.slice(pageStart, pageEnd);

  const selectedTransactions = transactions.filter((transaction) => transaction.selected);
  const selectedCount = selectedTransactions.length;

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

  const handleSelectAll = (selected: boolean) => {
    transactions.forEach((transaction) => {
      onUpdate(transaction.id, { selected });
    });
  };

  const handleAcceptAllGreen = () => {
    transactions.forEach((transaction) => {
      const isGreen = (transaction.categorizationTier || "red") === "green";
      onUpdate(transaction.id, { selected: isGreen });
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Review Transactions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 p-4 bg-surface-inset rounded-lg space-y-3">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="text-sm text-secondary">Selected: </span>
              <span className="font-semibold text-primary">
                {selectedCount} of {transactions.length}
              </span>
            </div>
            <div className="h-4 w-px bg-gray-500" />
            <div className="text-sm text-green-400">Income: ${(totalIncome / 100).toFixed(2)}</div>
            <div className="text-sm text-red-400">Expenses: ${(totalExpense / 100).toFixed(2)}</div>
            <div className="text-sm text-green-500">Green: {tierCounts.green}</div>
            <div className="text-sm text-amber-500">Yellow: {tierCounts.yellow}</div>
            <div className="text-sm text-red-500">Red: {tierCounts.red}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <div className="flex items-center gap-2">
              <Select value={bulkCategoryId} onValueChange={setBulkCategoryId}>
                <SelectTrigger className="w-[220px] h-8">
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

        <div className="overflow-x-auto">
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
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-muted-foreground">
              Showing {pageStart + 1}-{Math.min(pageEnd, sortedTransactions.length)} of {sortedTransactions.length}
            </p>
            <div className="flex items-center gap-2">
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

        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={onImport} disabled={selectedCount === 0 || loading}>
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
