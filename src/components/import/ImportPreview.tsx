"use client";

import { ParsedTransaction } from "@/lib/types/import";
import { Category } from "@/lib/types/category";
import { ImportRow } from "./ImportRow";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface ImportPreviewProps {
  transactions: ParsedTransaction[];
  categories: Category[];
  onUpdate: (id: string, updates: Partial<ParsedTransaction>) => void;
  onRemove: (id: string) => void;
  onImport: () => void;
  onCancel: () => void;
  loading: boolean;
}

export function ImportPreview({
  transactions,
  categories,
  onUpdate,
  onRemove,
  onImport,
  onCancel,
  loading,
}: ImportPreviewProps) {
  const selectedTransactions = transactions.filter((t) => t.selected);
  const selectedCount = selectedTransactions.length;

  // Calculate total amount of selected transactions (in dollars)
  const totalAmount = selectedTransactions.reduce((sum, t) => {
    return sum + t.amount;
  }, 0);

  // Format total amount for display (convert cents to dollars)
  const displayTotal = Math.abs(totalAmount) / 100;
  const totalIncome = selectedTransactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Math.abs(t.amount), 0) / 100;
  const totalExpense = selectedTransactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0) / 100;

  const handleSelectAll = () => {
    const allSelected = transactions.every((t) => t.selected);
    transactions.forEach((t) => {
      onUpdate(t.id, { selected: !allSelected });
    });
  };

  const allSelected = transactions.every((t) => t.selected);
  const someSelected = transactions.some((t) => t.selected);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Review Transactions</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Bar */}
        <div className="mb-4 p-4 bg-surface-inset rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div>
              <span className="text-sm text-secondary">
                Selected:{" "}
              </span>
              <span className="font-semibold text-primary">
                {selectedCount} of {transactions.length}
              </span>
            </div>
            <div className="h-4 w-px bg-gray-500" />
            <div>
              <span className="text-sm text-success">
                Income: ${totalIncome.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-sm text-danger">
                Expenses: ${totalExpense.toFixed(2)}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSelectAll}
            disabled={loading}
          >
            {allSelected ? "Deselect All" : "Select All"}
          </Button>
        </div>

        {/* Transactions Table */}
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
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">
                  Date
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">
                  Description
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">
                  Amount
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">
                  Type
                </th>
                <th className="py-3 px-4 text-left text-sm font-medium text-primary">
                  Category
                </th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <ImportRow
                  key={transaction.id}
                  transaction={transaction}
                  categories={categories}
                  onUpdate={onUpdate}
                  onRemove={onRemove}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={onImport}
            disabled={selectedCount === 0 || loading}
          >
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
