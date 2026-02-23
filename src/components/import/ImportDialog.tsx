'use client';

/**
 * Main CSV Import Wizard Dialog
 */

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useCSVImport } from '@/lib/hooks/useCSVImport';
import { ImportStep, FieldType } from '@/lib/types/csvImport';
import { ChevronLeft } from 'lucide-react';
import { ImportSourceSelector } from './ImportSourceSelector';
import { UploadStep } from './UploadStep';
import { ColumnMappingStep } from './ColumnMappingStep';
import { DateFormatSelector } from './DateFormatSelector';
import { ImportReviewTable } from './ImportReviewTable';
import { ImportComplete } from './ImportComplete';

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  importSourceId?: string; // Pre-selected import source
  onComplete?: () => void; // Callback after successful import
}

export function ImportDialog({
  open,
  onOpenChange,
  importSourceId,
  onComplete,
}: ImportDialogProps) {
  const importState = useCSVImport();
  const hasSetSourceRef = React.useRef(false);
  const prevOpenRef = React.useRef(open);

  const handleOpenChange = (newOpen: boolean) => {
    // If trying to close and not on complete step, ask for confirmation
    if (!newOpen && importState.step !== ImportStep.COMPLETE && importState.step !== ImportStep.SOURCE_SELECTION) {
      const confirmed = window.confirm(
        'Are you sure you want to cancel the import? Any progress will be lost.'
      );
      if (!confirmed) {
        return; // Don't close
      }
    }
    onOpenChange(newOpen);
  };

  // Set import source ID when dialog opens if provided (only once per dialog open)
  React.useEffect(() => {
    if (open && importSourceId && !hasSetSourceRef.current) {
      importState.setImportSourceId(importSourceId);
      hasSetSourceRef.current = true;
    }
  }, [open, importSourceId, importState.setImportSourceId]);

  // Reset state when dialog closes
  React.useEffect(() => {
    // Only reset when transitioning from open to closed
    if (prevOpenRef.current && !open) {
      importState.reset();
      hasSetSourceRef.current = false;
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
      ImportStep.SOURCE_SELECTION,
      ImportStep.UPLOAD,
      ImportStep.COLUMN_MAPPING,
      ImportStep.DATE_FORMAT,
      ImportStep.REVIEW,
      ImportStep.COMPLETE,
    ];
    return steps.indexOf(step) + 1;
  };

  const getTotalSteps = (): number => {
    // If source is pre-selected, skip source selection step
    return importSourceId ? 5 : 6;
  };

  const getProgressPercentage = (): number => {
    const currentStep = getStepNumber(importState.step);
    const totalSteps = getTotalSteps();
    return (currentStep / totalSteps) * 100;
  };

  const getStepTitle = (): string => {
    switch (importState.step) {
      case ImportStep.SOURCE_SELECTION:
        return 'Select Import Source';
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
      importState.step !== ImportStep.SOURCE_SELECTION &&
      importState.step !== ImportStep.COMPLETE &&
      !importState.loading
    );
  };

  const renderStepContent = () => {
    switch (importState.step) {
      case ImportStep.SOURCE_SELECTION:
        return (
          <ImportSourceSelector
            onSelect={(sourceId, sourceName) =>
              importState.setImportSourceId(sourceId, sourceName)
            }
          />
        );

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
