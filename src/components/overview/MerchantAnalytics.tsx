"use client";

import { useMemo } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DashboardSectionHeader,
  DashboardSurface,
} from "@/components/design-system";
import { Transaction } from "@/lib/types/transaction";
import { formatMoney } from "@/lib/utils/money";
import { useTransactions } from "@/lib/hooks/useTransactions";

interface MerchantRow {
  categoryColor: string;
  categoryName: string;
  rank: number;
  name: string;
  frequency: number;
  avgTransactionCents: number;
  totalSpentCents: number;
}

interface MerchantAnalyticsProps {
  monthDate: Date;
}

const MAX_MERCHANTS = 5;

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
    const map = new Map<
      string,
      {
        count: number;
        total: number;
        categoryTotals: Map<string, { color: string; name: string; total: number }>;
      }
    >();

    transactions.forEach((transaction: Transaction) => {
      const name = transaction.cleanedMerchant || transaction.name || "Unknown";
      const categoryKey = transaction.categoryId || transaction.categoryName || "uncategorized";
      const existing = map.get(name) || {
        count: 0,
        total: 0,
        categoryTotals: new Map<string, { color: string; name: string; total: number }>(),
      };

      existing.count += 1;
      existing.total += transaction.amount;

      const existingCategory = existing.categoryTotals.get(categoryKey) || {
        color: transaction.categoryColor || "#94A3B8",
        name: transaction.categoryName || "Uncategorized",
        total: 0,
      };

      existingCategory.total += transaction.amount;
      existing.categoryTotals.set(categoryKey, existingCategory);
      map.set(name, existing);
    });

    return Array.from(map.entries())
      .sort((left, right) => right[1].total - left[1].total)
      .slice(0, MAX_MERCHANTS)
      .map(([name, data], index) => {
        const dominantCategory = Array.from(data.categoryTotals.values()).sort(
          (left, right) => right.total - left.total
        )[0] || {
          color: "#94A3B8",
          name: "Uncategorized",
        };

        return {
          categoryColor: dominantCategory.color,
          categoryName: dominantCategory.name,
          rank: index + 1,
          name,
          frequency: data.count,
          avgTransactionCents: Math.round(data.total / data.count),
          totalSpentCents: data.total,
        };
      });
  }, [transactions]);
  const maxMerchantSpend = Math.max(
    ...merchants.map((merchant) => merchant.totalSpentCents),
    1
  );

  if (loading) {
    return (
      <DashboardSurface className="min-h-[400px] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#bef264]" />
      </DashboardSurface>
    );
  }

  return (
    <DashboardSurface className="min-h-[400px]">
      <DashboardSectionHeader eyebrow="Merchant Analytics" className="mb-5" />

      <div className="flex-1 overflow-hidden">
        {merchants.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm dashboard-text-muted">
            No transactions for this month
          </div>
        ) : (
          <TooltipProvider delayDuration={120}>
            <div>
              <div className="dashboard-table-head grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.08] pb-2">
                <span />
                <span>Merchant</span>
                <span className="text-right">Total</span>
              </div>

              {merchants.map((merchant, index) => (
                <div
                  key={merchant.name}
                  className={`dashboard-row-reveal relative grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-[color:var(--dashboard-row-hover)] ${
                    index > 0 ? "border-t border-white/[0.06]" : ""
                  }`}
                  style={{
                    animationDelay: `${index * 35}ms`,
                  }}
                >
                  <div
                    className="pointer-events-none absolute bottom-0 left-[46px] h-1 rounded-full opacity-80"
                    style={{
                      width: `${Math.max((merchant.totalSpentCents / maxMerchantSpend) * 70, 8)}%`,
                      backgroundColor: merchant.categoryColor,
                    }}
                  />
                  <span className="w-7 shrink-0 text-xs tabular-nums dashboard-text-muted">
                    {String(merchant.rank).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {merchant.name}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex cursor-default items-center">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: merchant.categoryColor }}
                            />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          className="dashboard-tooltip text-[11px] text-white"
                        >
                          {merchant.categoryName}
                        </TooltipContent>
                      </Tooltip>
                      <span>{merchant.frequency}x</span>
                      <span className="text-white/20">·</span>
                      <span>
                        Avg{" "}
                        {formatMoney(merchant.avgTransactionCents, "USD", {
                          compact: true,
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="dashboard-money shrink-0 text-right text-sm font-semibold text-white">
                    {formatMoney(merchant.totalSpentCents, "USD")}
                  </span>
                </div>
              ))}
            </div>
          </TooltipProvider>
        )}
      </div>
    </DashboardSurface>
  );
}
