'use client';

/**
 * Transaction Review and Edit Table
 */

import { ParsedTransactionWithValidation, FieldType } from '@/lib/types/csvImport';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle } from 'lucide-react';
import { ImportValidationRow } from './ImportValidationRow';
import { formatCurrency } from '@/lib/utils/formatters';
import { hasErrors } from '@/lib/utils/csvValidator';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';

interface ImportReviewTableProps {
  transactions: ParsedTransactionWithValidation[];
  selectedIds: Set<string>;
  columnMappings: Map<FieldType, number>;
  onToggleSelection: (id: string) => void;
  onToggleSelectAll: () => void;
  onUpdateTransaction: (id: string, updates: Partial<ParsedTransactionWithValidation>) => void;
  onRemoveTransaction: (id: string) => void;
  onImport: (userId: string) => Promise<{ success: boolean; error?: string }>;
  loading?: boolean;
  canProceed: boolean;
}

export function ImportReviewTable({
  transactions,
  selectedIds,
  columnMappings,
  onToggleSelection,
  onToggleSelectAll,
  onUpdateTransaction,
  onRemoveTransaction,
  onImport,
  loading,
  canProceed,
}: ImportReviewTableProps) {
  const { user } = useAuth();

  const handleImport = async () => {
    if (!user?.uid) return;
    await onImport(user.uid);
  };

  // Check which optional fields were mapped
  const showCategory = columnMappings.has(FieldType.CATEGORY);
  const showNotes = columnMappings.has(FieldType.NOTES);

  const validTransactionCount = transactions.filter(
    tx => !hasErrors(tx.validationErrors)
  ).length;

  const totalIncome = transactions
    .filter(tx => selectedIds.has(tx.id) && tx.type === 'income')
    .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

  const totalExpense = transactions
    .filter(tx => selectedIds.has(tx.id) && tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const allSelected = selectedIds.size === validTransactionCount;
  const someSelected = selectedIds.size > 0 && selectedIds.size < validTransactionCount;

  return (
    <div className="flex flex-col space-y-4">
      {/* Summary Bar */}
      <Card className="p-4 shrink-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Selected</p>
              <p className="text-2xl font-bold">{selectedIds.size}</p>
            </div>
            <div className="h-12 w-px bg-border" />
            <div>
              <p className="text-sm text-muted-foreground">Total Income</p>
              <p className="text-lg font-semibold text-success">
                {formatCurrency(totalIncome)}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Expense</p>
              <p className="text-lg font-semibold text-danger">
                {formatCurrency(totalExpense)}
              </p>
            </div>
          </div>

          {validTransactionCount < transactions.length && (
            <Badge variant="destructive" className="gap-1">
              <AlertCircle className="h-3 w-3" />
              {transactions.length - validTransactionCount} invalid rows
            </Badge>
          )}
        </div>
      </Card>

      <div className="space-y-3 md:hidden">
        {transactions.map(transaction => {
          const errorCount = transaction.validationErrors.length;

          return (
            <Card
              key={transaction.id}
              className={errorCount > 0 ? 'border-destructive/50 bg-destructive/5 p-4' : 'p-4'}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <label className="flex items-start gap-3">
                  <Checkbox
                    checked={selectedIds.has(transaction.id)}
                    onCheckedChange={() => onToggleSelection(transaction.id)}
                    disabled={errorCount > 0}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{transaction.merchant}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Row {transaction.rowNumber} . {format(transaction.date, 'MMM dd, yyyy')}
                    </p>
                  </div>
                </label>
                <p className="text-sm font-semibold">
                  {formatCurrency(transaction.amount)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{transaction.type}</Badge>
                {showCategory && (
                  <Badge variant="outline">{transaction.categoryId || 'No category'}</Badge>
                )}
                {errorCount > 0 && (
                  <Badge variant="destructive">
                    {errorCount} error{errorCount !== 1 ? 's' : ''}
                  </Badge>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Table */}
      <div className="hidden max-h-[400px] overflow-auto rounded-lg border md:block">
        <Table>
          <TableHeader className="sticky top-0 bg-background z-10">
            <TableRow>
              <TableHead className="w-12">
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected}
                  onCheckedChange={onToggleSelectAll}
                />
              </TableHead>
              <TableHead className="w-16">Row</TableHead>
              <TableHead className="w-40">Date</TableHead>
              <TableHead>Merchant</TableHead>
              <TableHead className="w-48">Credit</TableHead>
              <TableHead className="w-48">Debit</TableHead>
              <TableHead className="w-32">Type</TableHead>
              {showCategory && <TableHead>Category</TableHead>}
              {showNotes && <TableHead>Notes</TableHead>}
              <TableHead className="w-12">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map(transaction => (
              <ImportValidationRow
                key={transaction.id}
                transaction={transaction}
                selected={selectedIds.has(transaction.id)}
                showCategory={showCategory}
                showNotes={showNotes}
                onToggleSelection={onToggleSelection}
                onUpdate={onUpdateTransaction}
                onRemove={onRemoveTransaction}
              />
            ))}
            {transactions.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8 + (showCategory ? 1 : 0) + (showNotes ? 1 : 0)}
                  className="text-center py-8 text-muted-foreground"
                >
                  No transactions to display
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {selectedIds.size === 0
            ? 'Select transactions to import'
            : `${selectedIds.size} transaction${selectedIds.size !== 1 ? 's' : ''} ready to import`}
        </p>

        <Button onClick={handleImport} disabled={!canProceed || loading} className="w-full sm:w-auto">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Import {selectedIds.size} Transaction{selectedIds.size !== 1 ? 's' : ''}
        </Button>
      </div>
    </div>
  );
}
