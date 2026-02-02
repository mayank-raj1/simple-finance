'use client';

/**
 * Date Format Confirmation Step
 */

import { CSVColumn, DateFormat } from '@/lib/types/csvImport';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { parseDateWithFormat } from '@/lib/utils/dateFormatDetector';
import { format } from 'date-fns';

interface DateFormatSelectorProps {
  columns: CSVColumn[];
  dateColumnIndex?: number;
  selectedFormat: DateFormat | null;
  onSelectFormat: (format: DateFormat) => void;
  onNext: () => void;
}

export function DateFormatSelector({
  columns,
  dateColumnIndex,
  selectedFormat,
  onSelectFormat,
  onNext,
}: DateFormatSelectorProps) {
  const dateColumn = columns.find(col => col.index === dateColumnIndex);
  const sampleDates = dateColumn?.sampleValues.slice(0, 3) || [];

  const formatOptions: Array<{ value: DateFormat; label: string; example: string }> = [
    { value: DateFormat.MM_DD_YYYY, label: 'MM/DD/YYYY', example: '12/31/2024' },
    { value: DateFormat.DD_MM_YYYY, label: 'DD/MM/YYYY', example: '31/12/2024' },
    { value: DateFormat.YYYY_MM_DD, label: 'YYYY-MM-DD', example: '2024-12-31' },
    { value: DateFormat.MM_DD_YYYY_DASH, label: 'MM-DD-YYYY', example: '12-31-2024' },
    { value: DateFormat.DD_MM_YYYY_DASH, label: 'DD-MM-YYYY', example: '31-12-2024' },
  ];

  const renderPreview = (dateStr: string, formatType: DateFormat) => {
    const parsed = parseDateWithFormat(dateStr, formatType);
    if (!parsed) {
      return <span className="text-destructive">Invalid</span>;
    }
    return <span className="text-green-600">{format(parsed, 'MMM dd, yyyy')}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 rounded-lg p-4">
        <p className="text-sm">
          Select the date format used in your CSV file. Preview shows how sample dates will be parsed.
        </p>
      </div>

      <RadioGroup
        value={selectedFormat || ''}
        onValueChange={(value) => onSelectFormat(value as DateFormat)}
      >
        <div className="space-y-4">
          {formatOptions.map(option => (
            <div
              key={option.value}
              className="flex items-start space-x-3 border rounded-lg p-4 hover:bg-accent/50 cursor-pointer"
              onClick={() => onSelectFormat(option.value)}
            >
              <RadioGroupItem value={option.value} id={option.value} />
              <div className="flex-1">
                <Label htmlFor={option.value} className="cursor-pointer">
                  <div className="font-medium">{option.label}</div>
                  <div className="text-sm text-muted-foreground">
                    Example: {option.example}
                  </div>
                </Label>

                {sampleDates.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-xs text-muted-foreground">Preview from your CSV:</p>
                    {sampleDates.map((dateStr, i) => (
                      <div key={i} className="text-sm font-mono">
                        {dateStr} → {renderPreview(dateStr, option.value)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </RadioGroup>

      <div className="flex justify-end pt-4">
        <Button onClick={onNext} disabled={!selectedFormat}>
          Continue
        </Button>
      </div>
    </div>
  );
}
