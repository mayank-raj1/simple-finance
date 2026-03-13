"use client";

import { useMemo } from "react";
import { Transaction } from "@/lib/types/transaction";
import { centsToDollars } from "@/lib/utils/money";
import { useTransactions } from "@/lib/hooks/useTransactions";

interface MerchantRow {
  rank: number;
  name: string;
  frequency: number;
  avgTransaction: number; // dollars
  totalSpent: number; // dollars
}

interface MerchantAnalyticsProps {
  monthDate: Date;
}

export function MerchantAnalytics({ monthDate }: MerchantAnalyticsProps) {
  const startDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const endDate = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

  const filters = useMemo(
    () => ({ startDate, endDate, type: "expense" as const }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthDate.getFullYear(), monthDate.getMonth()]
  );

  const { transactions, loading } = useTransactions(filters);

  const merchants: MerchantRow[] = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();

    transactions.forEach((transaction: Transaction) => {
      const name = transaction.cleanedMerchant || transaction.name || "Unknown";
      const existing = map.get(name) || { count: 0, total: 0 };
      existing.count += 1;
      existing.total += transaction.amount;
      map.set(name, existing);
    });

    return Array.from(map.entries())
      .sort((left, right) => right[1].total - left[1].total)
      .slice(0, 8)
      .map(([name, data], index) => ({
        rank: index + 1,
        name,
        frequency: data.count,
        avgTransaction: centsToDollars(Math.round(data.total / data.count)),
        totalSpent: centsToDollars(data.total),
      }));
  }, [transactions]);

  if (loading) {
    return (
      <div className="glass-card flex min-h-[400px] items-center justify-center p-6">
        <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#bef264]" />
      </div>
    );
  }

  return (
    <div className="glass-card flex min-h-[400px] flex-col p-6">
      <h3 className="mb-5 text-xs uppercase tracking-[0.2em] text-[#9ca3af]">
        Merchant Analytics
      </h3>

      <div className="flex-1 overflow-hidden">
        {merchants.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm text-[#9ca3af]">
            No transactions for this month
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[440px]">
              <div className="grid grid-cols-[40px_minmax(0,1.6fr)_70px_88px_92px] items-center gap-x-3 border-b border-white/5 px-2 pb-3 text-[10px] uppercase tracking-[0.15em] text-[#9ca3af]">
                <span></span>
                <span>Merchant</span>
                <span className="text-right">Freq</span>
                <span className="text-right">Avg</span>
                <span className="text-right">Total</span>
              </div>

              {merchants.map((merchant) => (
                <div
                  key={merchant.name}
                  className="grid grid-cols-[40px_minmax(0,1.6fr)_70px_88px_92px] items-center gap-x-3 rounded-lg px-2 py-3 transition-colors duration-500 ease-out hover:bg-white/[0.03]"
                >
                  <span className="w-8 text-xs tabular-nums text-[#9ca3af]">
                    {String(merchant.rank).padStart(2, "0")}
                  </span>
                  <span className="truncate text-sm font-medium text-white">
                    {merchant.name}
                  </span>
                  <span className="text-right text-xs tabular-nums text-[#9ca3af]">
                    {merchant.frequency}x
                  </span>
                  <span className="text-right text-xs tabular-nums text-[#9ca3af]">
                    ${merchant.avgTransaction.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums text-white">
                    ${merchant.totalSpent.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
