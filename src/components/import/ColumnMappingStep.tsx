'use client';

/**
 * Column Mapping Step
 */

import { CSVColumn, FieldType } from '@/lib/types/csvImport';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

interface ColumnMappingStepProps {
  columns: CSVColumn[];
  mappings: Map<FieldType, number>;
  onUpdateMapping: (field: FieldType, columnIndex: number | null) => void;
  onNext: () => void;
  canProceed: boolean;
}

const FIELD_LABELS: Record<FieldType, { label: string; required: boolean }> = {
  [FieldType.MERCHANT]: { label: 'Merchant / Description', required: true },
  [FieldType.DATE]: { label: 'Date', required: true },
  [FieldType.CREDIT]: { label: 'Credit / Income', required: true },
  [FieldType.DEBIT]: { label: 'Debit / Expense', required: true },
  [FieldType.CATEGORY]: { label: 'Category', required: false },
  [FieldType.TAGS]: { label: 'Tags', required: false },
  [FieldType.NOTES]: { label: 'Notes', required: false },
};

export function ColumnMappingStep({
  columns,
  mappings,
  onUpdateMapping,
  onNext,
  canProceed,
}: ColumnMappingStepProps) {
  const getMappedColumnIndex = (field: FieldType): number | null => {
    return mappings.get(field) ?? null;
  };

  const isColumnMapped = (columnIndex: number): boolean => {
    return Array.from(mappings.values()).includes(columnIndex);
  };

  const getAvailableColumns = (currentField: FieldType): CSVColumn[] => {
    const currentMapping = getMappedColumnIndex(currentField);
    return columns.filter(
      col => col.index === currentMapping || !isColumnMapped(col.index)
    );
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="bg-muted/50 rounded-lg p-4">
        <p className="text-sm">
          Map your CSV columns to transaction fields. Fields marked with{' '}
          <Badge variant="destructive" className="mx-1">Required</Badge> must be mapped.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-2">
        {Object.entries(FIELD_LABELS).map(([field, { label, required }]) => {
          const fieldType = field as FieldType;
          const mappedIndex = getMappedColumnIndex(fieldType);
          const availableColumns = getAvailableColumns(fieldType);

          return (
            <div key={field} className="flex items-start gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <label className="font-medium">{label}</label>
                  {required && (
                    <Badge variant="destructive" className="text-xs">
                      Required
                    </Badge>
                  )}
                </div>

                <Select
                  value={mappedIndex?.toString() ?? 'none'}
                  onValueChange={(value) => {
                    const index = value === 'none' ? null : parseInt(value);
                    onUpdateMapping(fieldType, index);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select column..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      <span className="text-muted-foreground">Not mapped</span>
                    </SelectItem>
                    {availableColumns.map(col => (
                      <SelectItem key={col.index} value={col.index.toString()}>
                        {col.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {mappedIndex !== null && (
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-2">Sample values:</p>
                  <div className="bg-muted rounded p-2 text-xs space-y-1">
                    {columns[mappedIndex]?.sampleValues.slice(0, 3).map((val, i) => (
                      <div key={i} className="truncate">
                        {val || <span className="text-muted-foreground italic">(empty)</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-4 border-t">
        <Button onClick={onNext} disabled={!canProceed}>
          Continue
        </Button>
      </div>
    </div>
  );
}
