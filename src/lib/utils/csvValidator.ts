/**
 * CSV Transaction Validation Utilities
 */

import { ValidationError, ParsedTransactionWithValidation } from '@/lib/types/csvImport';
import { isFuture } from 'date-fns';

/**
 * Validate a single transaction
 */
export function validateTransaction(
  tx: Partial<ParsedTransactionWithValidation>
): ValidationError[] {
  const errors: ValidationError[] = [];

  // Validate merchant
  if (!tx.merchant || tx.merchant.trim() === '') {
    errors.push({
      field: 'merchant',
      message: 'Merchant name is required',
      severity: 'error',
    });
  }

  // Validate date
  if (!tx.date || !(tx.date instanceof Date) || isNaN(tx.date.getTime())) {
    errors.push({
      field: 'date',
      message: 'Invalid date format',
      severity: 'error',
    });
  } else if (isFuture(tx.date)) {
    errors.push({
      field: 'date',
      message: 'Date is in the future',
      severity: 'warning',
    });
  }

  // Validate amount (handled separately in parsing, but check here too)
  if (tx.amount === undefined || tx.amount === null) {
    errors.push({
      field: 'amount',
      message: 'Amount is required',
      severity: 'error',
    });
  } else if (tx.amount === 0) {
    errors.push({
      field: 'amount',
      message: 'Amount must be greater than 0',
      severity: 'error',
    });
  }

  return errors;
}

/**
 * Validate credit/debit amounts (one must be populated, not both)
 */
export function validateAmount(
  creditStr: string,
  debitStr: string
): {
  isValid: boolean;
  amount?: number;
  type?: 'income' | 'expense';
  error?: ValidationError;
} {
  const credit = parseFloat(creditStr?.trim() || '0');
  const debit = parseFloat(debitStr?.trim() || '0');

  const hasCredit = !isNaN(credit) && credit > 0;
  const hasDebit = !isNaN(debit) && debit > 0;

  // Both empty
  if (!hasCredit && !hasDebit) {
    return {
      isValid: false,
      error: {
        field: 'amount',
        message: 'Either Credit or Debit amount is required',
        severity: 'error',
      },
    };
  }

  // Both populated
  if (hasCredit && hasDebit) {
    return {
      isValid: false,
      error: {
        field: 'amount',
        message: 'Cannot have both Credit and Debit amounts',
        severity: 'error',
      },
    };
  }

  // Credit (income) - negative amount
  if (hasCredit) {
    return {
      isValid: true,
      amount: Math.round(credit * 100) * -1, // Convert to cents, negative
      type: 'income',
    };
  }

  // Debit (expense) - positive amount
  if (hasDebit) {
    return {
      isValid: true,
      amount: Math.round(debit * 100), // Convert to cents, positive
      type: 'expense',
    };
  }

  return { isValid: false };
}

/**
 * Sanitize merchant name
 */
export function sanitizeMerchant(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .replace(/[^\w\s\-'.&]/g, ''); // Remove special characters except common ones
}

/**
 * Check if transaction has any errors (not warnings)
 */
export function hasErrors(errors: ValidationError[]): boolean {
  return errors.some(error => error.severity === 'error');
}

/**
 * Get error messages for a specific field
 */
export function getFieldErrors(
  errors: ValidationError[],
  field: string
): ValidationError[] {
  return errors.filter(error => error.field === field);
}
