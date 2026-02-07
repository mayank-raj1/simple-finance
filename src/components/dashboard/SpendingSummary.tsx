"use client";

import { SummaryCard } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { useIncome } from "@/lib/hooks/useIncome";
import { useMonthlyTotals } from "@/lib/hooks/useTransactions";

export function SpendingSummary() {
  const now = new Date();
  const { income } = useIncome();
  const { totals } = useMonthlyTotals(now.getFullYear(), now.getMonth() + 1);

  const monthlyIncome = income?.amount || 0;
  const remaining = monthlyIncome - totals.expenses;
  const isPositive = remaining >= 0;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryCard
        title="Monthly Income"
        value={
          <MoneyDisplay amount={monthlyIncome} className="text-green-500" />
        }
        trend={
          <span className="text-xs text-gray-400">Set budget</span>
        }
      />

      <SummaryCard
        title="Total Spent"
        value={
          <MoneyDisplay amount={totals.expenses} className="text-red-500" />
        }
        trend={
          <span className="text-xs text-gray-400">This month</span>
        }
      />

      <SummaryCard
        title="Remaining"
        value={
          <MoneyDisplay
            amount={Math.abs(remaining)}
            className={isPositive ? "text-green-500" : "text-red-500"}
          />
        }
        trend={
          <span className={`text-xs ${isPositive ? "text-green-400" : "text-red-400"}`}>
            {isPositive ? "Under budget" : "Over budget"}
          </span>
        }
      />
    </div>
  );
}
