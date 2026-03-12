"use client";

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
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

export function MerchantAnalytics() {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const filters = useMemo(
        () => ({ startDate, endDate, type: "expense" as const }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [now.getFullYear(), now.getMonth()]
    );

    const { transactions, loading } = useTransactions(filters);

    // Aggregate by merchant
    const merchants: MerchantRow[] = useMemo(() => {
        const map = new Map<string, { count: number; total: number }>();

        transactions.forEach((t: Transaction) => {
            const name = t.cleanedMerchant || t.name || "Unknown";
            const existing = map.get(name) || { count: 0, total: 0 };
            existing.count += 1;
            existing.total += t.amount;
            map.set(name, existing);
        });

        return Array.from(map.entries())
            .sort((a, b) => b[1].total - a[1].total)
            .slice(0, 8)
            .map(([name, data], i) => ({
                rank: i + 1,
                name,
                frequency: data.count,
                avgTransaction: centsToDollars(Math.round(data.total / data.count)),
                totalSpent: centsToDollars(data.total),
            }));
    }, [transactions]);

    if (loading) {
        return (
            <div className="glass-card p-6 min-h-[400px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#bef264]" />
            </div>
        );
    }

    return (
        <div className="glass-card p-6 glass-hover hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] flex flex-col">
            {/* Header */}
            <h3 className="text-xs uppercase tracking-[0.2em] text-[#9ca3af] mb-5">
                Merchant Analytics
            </h3>

            {/* Table header */}
            <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-3 items-center px-2 pb-3 border-b border-white/5 text-[10px] uppercase tracking-[0.15em] text-[#9ca3af]">
                <span></span>
                <span>Merchant</span>
                <span className="text-right">Freq</span>
                <span className="text-right">Avg</span>
                <span className="text-right">Total</span>
            </div>

            {/* Rows */}
            <div className="flex-1 overflow-y-auto">
                {merchants.length === 0 ? (
                    <div className="flex items-center justify-center h-32 text-[#9ca3af] text-sm">
                        No transactions this month
                    </div>
                ) : (
                    merchants.map((m) => (
                        <div
                            key={m.name}
                            className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-3 items-center px-2 py-3 rounded-lg transition-colors duration-500 ease-out hover:bg-white/[0.03] cursor-default"
                        >
                            <span className="text-[#9ca3af] text-xs w-6 tabular-nums">
                                {String(m.rank).padStart(2, "0")}
                            </span>
                            <span className="text-white text-sm font-medium truncate">
                                {m.name}
                            </span>
                            <span className="text-[#9ca3af] text-xs text-right tabular-nums">
                                {m.frequency}x
                            </span>
                            <span className="text-[#9ca3af] text-xs text-right tabular-nums">
                                ${m.avgTransaction.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                            </span>
                            <span className="text-white text-sm font-semibold text-right tabular-nums">
                                ${m.totalSpent.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                            </span>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
