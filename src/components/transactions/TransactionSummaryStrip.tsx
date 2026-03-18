"use client";

import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import type { TransactionSummaryData } from "@/lib/utils/transactionPageData";
import { cn } from "@/lib/utils";

interface TransactionSummaryStripProps {
  summary: TransactionSummaryData;
  loading?: boolean;
}

interface SummaryItemProps {
  label: string;
  amount: number;
  amountClassName?: string;
}

function SummaryItem({ label, amount, amountClassName }: SummaryItemProps) {
  return (
    <div className="space-y-2 border-b border-white/[0.08] pb-4 last:border-b-0 last:pb-0 sm:border-b-0 sm:border-r sm:border-white/[0.08] sm:pb-0 sm:pr-6 sm:last:border-r-0 sm:last:pr-0">
      <p className="text-[11px] uppercase tracking-[0.24em] text-white/45">
        {label}
      </p>
      <MoneyDisplay
        amount={amount}
        className={cn("text-2xl font-semibold tracking-tight text-white sm:text-[2rem]", amountClassName)}
      />
    </div>
  );
}

export function TransactionSummaryStrip({
  summary,
  loading = false,
}: TransactionSummaryStripProps) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="space-y-2 border-b border-white/[0.08] pb-4 last:border-b-0 last:pb-0 sm:border-b-0 sm:border-r sm:border-white/[0.08] sm:pb-0 sm:pr-6 sm:last:border-r-0 sm:last:pr-0"
          >
            <div className="h-3 w-16 animate-pulse rounded bg-gray-800" />
            <div className="h-8 w-28 animate-pulse rounded bg-gray-800" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryItem label="Income" amount={summary.income} />
      <SummaryItem
        label="Expenses"
        amount={summary.expenses}
        amountClassName={summary.expenseOverBudget ? "text-danger" : undefined}
      />
      <SummaryItem
        label="Net Savings"
        amount={summary.netSavings}
        amountClassName={summary.savingsNegative ? "text-danger" : undefined}
      />
    </div>
  );
}
