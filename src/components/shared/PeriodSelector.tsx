'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Support both legacy TimeRange format and new Period format
export type Period = '30d' | '90d' | 'ytd' | '1y' | 'all';
export type TimeRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';
export type PeriodValue = Period | TimeRange;

interface PeriodOption<T extends string> {
  value: T;
  label: string;
  shortLabel: string;
}

const PERIOD_OPTIONS: PeriodOption<Period>[] = [
  { value: '30d', label: 'Last 30 days', shortLabel: '30D' },
  { value: '90d', label: 'Last 90 days', shortLabel: '90D' },
  { value: 'ytd', label: 'Year to date', shortLabel: 'YTD' },
  { value: '1y', label: 'Last 12 months', shortLabel: '1Y' },
  { value: 'all', label: 'All time', shortLabel: 'All' },
];

const TIME_RANGE_OPTIONS: PeriodOption<TimeRange>[] = [
  { value: '1M', label: 'Last month', shortLabel: '1M' },
  { value: '3M', label: 'Last 3 months', shortLabel: '3M' },
  { value: '6M', label: 'Last 6 months', shortLabel: '6M' },
  { value: '1Y', label: 'Last year', shortLabel: '1Y' },
  { value: 'ALL', label: 'All time', shortLabel: 'All' },
];

interface PeriodSelectorProps<T extends string = Period> {
  value: T;
  onChange: (period: T) => void;
  variant?: 'dropdown' | 'tabs';
  optionSet?: 'period' | 'timeRange';
  className?: string;
}

export function PeriodSelector<T extends string = Period>({
  value,
  onChange,
  variant = 'dropdown',
  optionSet = 'period',
  className,
}: PeriodSelectorProps<T>) {
  const options = optionSet === 'timeRange'
    ? (TIME_RANGE_OPTIONS as PeriodOption<T>[])
    : (PERIOD_OPTIONS as PeriodOption<T>[]);
  const currentOption = options.find((opt) => opt.value === value);

  if (variant === 'tabs') {
    return (
      <div
        className={cn(
          'inline-flex gap-1 p-1 bg-container-inset rounded-lg',
          className
        )}
      >
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              'px-3 py-1.5 text-sm font-medium rounded-md transition-all',
              value === option.value
                ? 'bg-container shadow-border-xs text-primary'
                : 'text-secondary hover:text-primary'
            )}
          >
            {option.shortLabel}
          </button>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={cn('gap-2', className)}>
          {currentOption?.label}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={cn(value === option.value && 'bg-accent')}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
