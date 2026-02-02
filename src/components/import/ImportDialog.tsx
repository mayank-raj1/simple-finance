'use client';

/**
 * Main CSV Import Wizard Dialog
 */

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useCSVImport } from '@/lib/hooks/useCSVImport';
import { ImportStep } from '@/lib/types/csvImport';
import { ChevronLeft } from 'lucide-react';
import { AccountSelector } from './AccountSelector';
import { UploadStep } from './UploadStep';
import { ColumnMappingStep } from './ColumnMappingStep';
import { DateFormatSelector } from './DateFormatSelector';
import { ImportReviewTable } from './ImportReviewTable';
import { ImportComplete } from './ImportComplete';

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId?: string; // Pre-selected account (from Account Card)
  onComplete?: () => void; // Callback after successful import
}

export function ImportDialog({
  open,
  onOpenChange,
  accountId,
  onComplete,
}: ImportDialogProps) {
  const importState = useCSVImport();
  const hasSetAccountRef = React.useRef(false);
  const prevOpenRef = React.useRef(open);

  const handleOpenChange = (newOpen: boolean) => {
    // If trying to close and not on complete step, ask for confirmation
    if (!newOpen && importState.step !== ImportStep.COMPLETE && importState.step !== ImportStep.ACCOUNT_SELECTION) {
      const confirmed = window.confirm(
        'Are you sure you want to cancel the import? Any progress will be lost.'
      );
      if (!confirmed) {
        return; // Don't close
      }
    }
    onOpenChange(newOpen);
  };

  // Set account ID when dialog opens if provided (only once per dialog open)
  React.useEffect(() => {
    if (open && accountId && !hasSetAccountRef.current) {
      importState.setAccountId(accountId);
      hasSetAccountRef.current = true;
    }
  }, [open, accountId, importState.setAccountId]);

  // Reset state when dialog closes
  React.useEffect(() => {
    // Only reset when transitioning from open to closed
    if (prevOpenRef.current && !open) {
      importState.reset();
      hasSetAccountRef.current = false;
    }
    prevOpenRef.current = open;
  }, [open, importState.reset]);

  const handleClose = () => {
    if (importState.step === ImportStep.COMPLETE && onComplete) {
      onComplete();
    }
    handleOpenChange(false);
  };

  const getStepNumber = (step: ImportStep): number => {
    const steps = [
      ImportStep.ACCOUNT_SELECTION,
      ImportStep.UPLOAD,
      ImportStep.COLUMN_MAPPING,
      ImportStep.DATE_FORMAT,
      ImportStep.REVIEW,
      ImportStep.COMPLETE,
    ];
    return steps.indexOf(step) + 1;
  };

  const getTotalSteps = (): number => {
    // If account is pre-selected, skip account selection step
    return accountId ? 5 : 6;
  };

  const getProgressPercentage = (): number => {
    const currentStep = getStepNumber(importState.step);
    const totalSteps = getTotalSteps();
    return (currentStep / totalSteps) * 100;
  };

  const getStepTitle = (): string => {
    switch (importState.step) {
      case ImportStep.ACCOUNT_SELECTION:
        return 'Select Account';
      case ImportStep.UPLOAD:
        return 'Upload CSV File';
      case ImportStep.COLUMN_MAPPING:
        return 'Map Columns';
      case ImportStep.DATE_FORMAT:
        return 'Confirm Date Format';
      case ImportStep.REVIEW:
        return 'Review Transactions';
      case ImportStep.COMPLETE:
        return 'Import Complete';
      default:
        return 'Import Transactions';
    }
  };

  const canGoBack = (): boolean => {
    return (
      importState.step !== ImportStep.ACCOUNT_SELECTION &&
      importState.step !== ImportStep.COMPLETE &&
      !importState.loading
    );
  };

  const renderStepContent = () => {
    switch (importState.step) {
      case ImportStep.ACCOUNT_SELECTION:
        return <AccountSelector onSelect={importState.setAccountId} />;

      case ImportStep.UPLOAD:
        return (
          <UploadStep
            onUpload={importState.parseCSVHeaders}
            loading={importState.loading}
            error={importState.error}
          />
        );

      case ImportStep.COLUMN_MAPPING:
        return (
          <ColumnMappingStep
            columns={importState.columns}
            mappings={importState.columnMappings}
            onUpdateMapping={importState.updateColumnMapping}
            onNext={importState.detectDateFormat}
            canProceed={importState.canProceedFromMapping()}
          />
        );

      case ImportStep.DATE_FORMAT:
        return (
          <DateFormatSelector
            columns={importState.columns}
            dateColumnIndex={importState.columnMappings.get(FieldType.DATE)}
            selectedFormat={importState.dateFormat}
            onSelectFormat={importState.setDateFormat}
            onNext={importState.parseTransactions}
          />
        );

      case ImportStep.REVIEW:
        return (
          <ImportReviewTable
            transactions={importState.transactions}
            selectedIds={importState.selectedTransactionIds}
            columnMappings={importState.columnMappings}
            onToggleSelection={importState.toggleTransactionSelection}
            onToggleSelectAll={importState.toggleSelectAll}
            onUpdateTransaction={importState.updateTransaction}
            onRemoveTransaction={importState.removeTransaction}
            onImport={importState.executeImport}
            loading={importState.loading}
            canProceed={importState.canProceedFromReview()}
          />
        );

      case ImportStep.COMPLETE:
        return (
          <ImportComplete
            count={importState.selectedTransactionIds.size}
            onClose={handleClose}
          />
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!w-[80vw] !max-w-[1400px] sm:!max-w-[1400px] max-h-[90vh] flex flex-col p-0">
        <div className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-center gap-4">
            {canGoBack() && (
              <Button
                variant="ghost"
                size="icon"
                onClick={importState.prevStep}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            <div>
              <DialogTitle>{getStepTitle()}</DialogTitle>
              {importState.step !== ImportStep.COMPLETE && (
                <p className="text-sm text-muted-foreground mt-1">
                  Step {getStepNumber(importState.step)} of {getTotalSteps()}
                </p>
              )}
            </div>
          </div>

          {importState.step !== ImportStep.COMPLETE && (
            <Progress value={getProgressPercentage()} className="mt-4" />
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {renderStepContent()}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Fix React import
import React from 'react';
import { FieldType } from '@/lib/types/csvImport';
