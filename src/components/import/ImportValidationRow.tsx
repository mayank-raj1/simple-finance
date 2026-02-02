'use client';

/**
 * Single Editable Transaction Row with Validation
 */

import { useState } from 'react';
import { ParsedTransactionWithValidation } from '@/lib/types/csvImport';
import { TableCell, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, Trash2, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/utils/formatters';
import { hasErrors, getFieldErrors } from '@/lib/utils/csvValidator';
import { useCategories } from '@/lib/hooks/useCategories';

interface ImportValidationRowProps {
  transaction: ParsedTransactionWithValidation;
  selected: boolean;
  showCategory?: boolean;
  showNotes?: boolean;
  onToggleSelection: (id: string) => void;
  onUpdate: (id: string, updates: Partial<ParsedTransactionWithValidation>) => void;
  onRemove: (id: string) => void;
}

export function ImportValidationRow({
  transaction,
  selected,
  showCategory = true,
  showNotes = false,
  onToggleSelection,
  onUpdate,
  onRemove,
}: ImportValidationRowProps) {
  const { categories } = useCategories();
  const [isEditing, setIsEditing] = useState(false);

  const hasError = hasErrors(transaction.validationErrors);
  const merchantErrors = getFieldErrors(transaction.validationErrors, 'merchant');
  const dateErrors = getFieldErrors(transaction.validationErrors, 'date');
  const amountErrors = getFieldErrors(transaction.validationErrors, 'amount');

  const isIncome = transaction.type === 'income';
  const displayAmount = Math.abs(transaction.amount) / 100;

  const handleMerchantChange = (value: string) => {
    onUpdate(transaction.id, { merchant: value });
  };

  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      onUpdate(transaction.id, { date });
    }
  };

  const handleAmountChange = (value: string, type: 'credit' | 'debit') => {
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue <= 0) return;

    const amountInCents = Math.round(numValue * 100);
    onUpdate(transaction.id, {
      amount: type === 'credit' ? -amountInCents : amountInCents,
      type: type === 'credit' ? 'income' : 'expense',
    });
  };

  const handleTypeChange = (type: 'income' | 'expense') => {
    const absAmount = Math.abs(transaction.amount);
    onUpdate(transaction.id, {
      type,
      amount: type === 'income' ? -absAmount : absAmount,
    });
  };

  const handleCategoryChange = (categoryId: string) => {
    onUpdate(transaction.id, {
      categoryId: categoryId === 'none' ? undefined : categoryId,
    });
  };

  return (
    <TableRow
      className={cn(
        hasError && 'bg-destructive/5 border-destructive/50',
        !selected && !hasError && 'opacity-60'
      )}
    >
      {/* Selection Checkbox */}
      <TableCell>
        <Checkbox
          checked={selected}
          onCheckedChange={() => onToggleSelection(transaction.id)}
          disabled={hasError}
        />
      </TableCell>

      {/* Row Number */}
      <TableCell className="font-mono text-xs text-muted-foreground">
        {transaction.rowNumber}
      </TableCell>

      {/* Date */}
      <TableCell>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        'w-full justify-start text-left font-normal',
                        dateErrors.length > 0 && 'border-destructive'
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(transaction.date, 'MMM dd, yyyy')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={transaction.date}
                      onSelect={handleDateChange}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </TooltipTrigger>
            {dateErrors.length > 0 && (
              <TooltipContent>
                {dateErrors.map((err, i) => (
                  <p key={i} className="text-xs">{err.message}</p>
                ))}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </TableCell>

      {/* Merchant */}
      <TableCell>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Input
                value={transaction.merchant}
                onChange={(e) => handleMerchantChange(e.target.value)}
                className={cn(
                  'h-8',
                  merchantErrors.length > 0 && 'border-destructive'
                )}
                placeholder="Merchant name"
              />
            </TooltipTrigger>
            {merchantErrors.length > 0 && (
              <TooltipContent>
                {merchantErrors.map((err, i) => (
                  <p key={i} className="text-xs">{err.message}</p>
                ))}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </TableCell>

      {/* Credit (Income) */}
      <TableCell>
        <Input
          type="number"
          step="0.01"
          value={isIncome ? displayAmount : ''}
          onChange={(e) => handleAmountChange(e.target.value, 'credit')}
          className={cn(
            'h-8 w-full',
            amountErrors.length > 0 && 'border-destructive'
          )}
          placeholder="0.00"
        />
      </TableCell>

      {/* Debit (Expense) */}
      <TableCell>
        <Input
          type="number"
          step="0.01"
          value={!isIncome ? displayAmount : ''}
          onChange={(e) => handleAmountChange(e.target.value, 'debit')}
          className={cn(
            'h-8 w-full',
            amountErrors.length > 0 && 'border-destructive'
          )}
          placeholder="0.00"
        />
      </TableCell>

      {/* Type */}
      <TableCell>
        <Select value={transaction.type} onValueChange={handleTypeChange}>
          <SelectTrigger className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="expense">Expense</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>

      {/* Category */}
      {showCategory && (
        <TableCell>
          <Select
            value={transaction.categoryId || 'none'}
            onValueChange={handleCategoryChange}
          >
            <SelectTrigger className="h-8">
              <SelectValue placeholder="No category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                <span className="text-muted-foreground">No category</span>
              </SelectItem>
              {categories?.map(cat => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.icon} {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableCell>
      )}

      {/* Notes */}
      {showNotes && (
        <TableCell>
          <Input
            value={transaction.notes || ''}
            onChange={(e) => onUpdate(transaction.id, { notes: e.target.value })}
            className="h-8"
            placeholder="Add notes..."
          />
        </TableCell>
      )}

      {/* Actions */}
      <TableCell>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onRemove(transaction.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Remove row</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </TableCell>
    </TableRow>
  );
}
