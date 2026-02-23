/**
 * CSV Import State Management Hook
 */

import { useState, useCallback } from 'react';
import {
  CSVColumn,
  FieldType,
  DateFormat,
  ImportStep,
  ParsedTransactionWithValidation,
} from '@/lib/types/csvImport';
import {
  parseCSVHeaders as extractCSVHeaders,
  autoMapColumns,
  validateMappings,
} from '@/lib/utils/csvColumnMapper';
import { detectDateFormat as autoDetectDateFormat } from '@/lib/utils/dateFormatDetector';
import { parseCSVWithMappings } from '@/lib/utils/csvParser';
import { validateTransaction } from '@/lib/utils/csvValidator';
import { createBulkTransactions } from '@/lib/services/transactionService';
import { touchImportSourceLastUsed } from '@/lib/services/importSourceService';

interface UseCSVImportState {
  step: ImportStep;
  importSourceId: string | null;
  importSourceName: string | null;
  csvContent: string | null;
  columns: CSVColumn[];
  columnMappings: Map<FieldType, number>;
  dateFormat: DateFormat | null;
  transactions: ParsedTransactionWithValidation[];
  selectedTransactionIds: Set<string>;
  loading: boolean;
  error: string | null;
}

export function useCSVImport() {
  const [state, setState] = useState<UseCSVImportState>({
    step: ImportStep.SOURCE_SELECTION,
    importSourceId: null,
    importSourceName: null,
    csvContent: null,
    columns: [],
    columnMappings: new Map(),
    dateFormat: null,
    transactions: [],
    selectedTransactionIds: new Set(),
    loading: false,
    error: null,
  });

  // Set import source (or skip with null)
  const setImportSourceId = useCallback((sourceId: string | null, sourceName?: string) => {
    setState(prev => ({
      ...prev,
      importSourceId: sourceId,
      importSourceName: sourceName || null,
      step: ImportStep.UPLOAD,
    }));
  }, []);

  // Parse CSV headers and prepare for column mapping
  const parseCSVHeaders = useCallback((content: string) => {
    try {
      const columns = extractCSVHeaders(content);
      const autoMappings = autoMapColumns(columns);

      setState(prev => ({
        ...prev,
        csvContent: content,
        columns,
        columnMappings: autoMappings,
        step: ImportStep.COLUMN_MAPPING,
        error: null,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to parse CSV',
      }));
    }
  }, []);

  // Update column mapping
  const updateColumnMapping = useCallback(
    (field: FieldType, columnIndex: number | null) => {
      setState(prev => {
        const newMappings = new Map(prev.columnMappings);
        if (columnIndex === null) {
          newMappings.delete(field);
        } else {
          newMappings.set(field, columnIndex);
        }
        return { ...prev, columnMappings: newMappings };
      });
    },
    []
  );

  // Detect date format from mapped date column
  const detectDateFormat = useCallback(() => {
    const dateColumnIndex = state.columnMappings.get(FieldType.DATE);
    if (dateColumnIndex === undefined) return;

    const dateColumn = state.columns.find(col => col.index === dateColumnIndex);
    if (!dateColumn) return;

    const detected = autoDetectDateFormat(dateColumn.sampleValues);
    setState(prev => ({
      ...prev,
      dateFormat: detected.format,
      step: ImportStep.DATE_FORMAT,
    }));
  }, [state.columnMappings, state.columns]);

  // Manually set date format
  const setDateFormat = useCallback((format: DateFormat) => {
    setState(prev => ({ ...prev, dateFormat: format }));
  }, []);

  // Parse transactions with current mappings and date format
  const parseTransactions = useCallback(() => {
    if (!state.csvContent || !state.dateFormat) return;

    try {
      setState(prev => ({ ...prev, loading: true }));

      const transactions = parseCSVWithMappings(
        state.csvContent,
        state.columnMappings,
        state.dateFormat
      );

      // Auto-select transactions without errors
      const selectedIds = new Set(
        transactions
          .filter(tx => tx.validationErrors.every(e => e.severity !== 'error'))
          .map(tx => tx.id)
      );

      setState(prev => ({
        ...prev,
        transactions,
        selectedTransactionIds: selectedIds,
        step: ImportStep.REVIEW,
        loading: false,
        error: null,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to parse transactions',
      }));
    }
  }, [state.csvContent, state.dateFormat, state.columnMappings]);

  // Update a transaction (inline editing)
  const updateTransaction = useCallback(
    (id: string, updates: Partial<ParsedTransactionWithValidation>) => {
      setState(prev => {
        const updatedTransactions = prev.transactions.map(tx => {
          if (tx.id !== id) return tx;

          const updated = { ...tx, ...updates };
          // Re-validate after update
          updated.validationErrors = validateTransaction(updated);
          return updated;
        });

        return { ...prev, transactions: updatedTransactions };
      });
    },
    []
  );

  // Remove a transaction
  const removeTransaction = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      transactions: prev.transactions.filter(tx => tx.id !== id),
      selectedTransactionIds: new Set(
        Array.from(prev.selectedTransactionIds).filter(txId => txId !== id)
      ),
    }));
  }, []);

  // Toggle transaction selection
  const toggleTransactionSelection = useCallback((id: string) => {
    setState(prev => {
      const newSelected = new Set(prev.selectedTransactionIds);
      if (newSelected.has(id)) {
        newSelected.delete(id);
      } else {
        newSelected.add(id);
      }
      return { ...prev, selectedTransactionIds: newSelected };
    });
  }, []);

  // Select all / deselect all
  const toggleSelectAll = useCallback(() => {
    setState(prev => {
      const hasSelection = prev.selectedTransactionIds.size > 0;
      if (hasSelection) {
        return { ...prev, selectedTransactionIds: new Set() };
      } else {
        const validIds = prev.transactions
          .filter(tx => tx.validationErrors.every(e => e.severity !== 'error'))
          .map(tx => tx.id);
        return { ...prev, selectedTransactionIds: new Set(validIds) };
      }
    });
  }, []);

  // Execute import
  const executeImport = useCallback(async (userId: string) => {
    const selectedTransactions = state.transactions.filter(tx =>
      state.selectedTransactionIds.has(tx.id)
    );

    if (selectedTransactions.length === 0) {
      setState(prev => ({ ...prev, error: 'No transactions selected' }));
      return { success: false, error: 'No transactions selected' };
    }

    try {
      setState(prev => ({ ...prev, loading: true }));

      // Convert to format expected by createBulkTransactions
      const transactionsToImport = selectedTransactions.map(tx => ({
        id: tx.id,
        date: tx.date,
        name: tx.merchant,
        amount: tx.amount,
        type: tx.type,
        categoryId: tx.categoryId,
        tagIds: tx.tagIds,
        notes: tx.notes,
        selected: true,
      }));

      const result = await createBulkTransactions(
        userId,
        state.importSourceId,
        transactionsToImport,
        state.importSourceName || undefined
      );

      // Touch import source last used timestamp
      if (state.importSourceId) {
        await touchImportSourceLastUsed(userId, state.importSourceId).catch(() => {});
      }

      setState(prev => ({
        ...prev,
        loading: false,
        step: ImportStep.COMPLETE,
        error: null,
      }));

      return { success: true, count: result.imported };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to import transactions';
      setState(prev => ({ ...prev, loading: false, error: errorMessage }));
      return { success: false, error: errorMessage };
    }
  }, [state.importSourceId, state.importSourceName, state.transactions, state.selectedTransactionIds]);

  // Navigation
  const nextStep = useCallback(() => {
    const steps = [
      ImportStep.SOURCE_SELECTION,
      ImportStep.UPLOAD,
      ImportStep.COLUMN_MAPPING,
      ImportStep.DATE_FORMAT,
      ImportStep.REVIEW,
      ImportStep.COMPLETE,
    ];
    const currentIndex = steps.indexOf(state.step);
    if (currentIndex < steps.length - 1) {
      setState(prev => ({ ...prev, step: steps[currentIndex + 1] }));
    }
  }, [state.step]);

  const prevStep = useCallback(() => {
    const steps = [
      ImportStep.SOURCE_SELECTION,
      ImportStep.UPLOAD,
      ImportStep.COLUMN_MAPPING,
      ImportStep.DATE_FORMAT,
      ImportStep.REVIEW,
    ];
    const currentIndex = steps.indexOf(state.step);
    if (currentIndex > 0) {
      setState(prev => ({ ...prev, step: steps[currentIndex - 1] }));
    }
  }, [state.step]);

  const reset = useCallback(() => {
    setState({
      step: ImportStep.SOURCE_SELECTION,
      importSourceId: null,
      importSourceName: null,
      csvContent: null,
      columns: [],
      columnMappings: new Map(),
      dateFormat: null,
      transactions: [],
      selectedTransactionIds: new Set(),
      loading: false,
      error: null,
    });
  }, []);

  // Validation helpers
  const canProceedFromMapping = useCallback(() => {
    const validation = validateMappings(state.columnMappings);
    return validation.isValid;
  }, [state.columnMappings]);

  const canProceedFromReview = useCallback(() => {
    return state.selectedTransactionIds.size > 0;
  }, [state.selectedTransactionIds]);

  return {
    // State
    ...state,
    // Actions
    setImportSourceId,
    parseCSVHeaders,
    updateColumnMapping,
    detectDateFormat,
    setDateFormat,
    parseTransactions,
    updateTransaction,
    removeTransaction,
    toggleTransactionSelection,
    toggleSelectAll,
    executeImport,
    nextStep,
    prevStep,
    reset,
    // Validation
    canProceedFromMapping,
    canProceedFromReview,
  };
}
