"use client";

import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";

interface MoneyDisplayProps {
  amount: number; // In cents
  currency?: string;
  className?: string;
  showSign?: boolean;
  colorCode?: boolean; // Green for positive, red for negative
  compact?: boolean;
}

export function MoneyDisplay({
  amount,
  currency = "USD",
  className,
  showSign = false,
  colorCode = false,
  compact = false,
}: MoneyDisplayProps) {
  const formatted = formatMoney(amount, currency, { showSign, compact });

  return (
    <span
      className={cn(
        colorCode && amount > 0 && "text-green-600",
        colorCode && amount < 0 && "text-red-600",
        className
      )}
    >
      {formatted}
    </span>
  );
}
