'use client';

import { MoneyDisplay } from '@/components/shared/MoneyDisplay';
import { TrendIndicator } from '@/components/shared/TrendIndicator';
import { cn } from '@/lib/utils';

interface NetWorthDisplayProps {
  netWorth: number;
  change?: number;
  changePercent?: number;
  periodLabel?: string;
  className?: string;
}

export function NetWorthDisplay({
  netWorth,
  change,
  changePercent,
  periodLabel,
  className,
}: NetWorthDisplayProps) {
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-baseline gap-3 flex-wrap">
        <MoneyDisplay
          amount={netWorth}
          className="text-4xl lg:text-5xl font-bold text-primary tracking-tight"
        />
        {changePercent !== undefined && (
          <TrendIndicator value={changePercent} size="lg" />
        )}
      </div>
      {change !== undefined && periodLabel && (
        <p className="text-secondary text-sm">
          <span
            className={cn(
              'font-medium',
              change >= 0 ? 'text-green-600' : 'text-red-600'
            )}
          >
            <MoneyDisplay amount={Math.abs(change)} showSign={false} />
          </span>{' '}
          {change >= 0 ? 'increase' : 'decrease'} {periodLabel}
        </p>
      )}
    </div>
  );
}
