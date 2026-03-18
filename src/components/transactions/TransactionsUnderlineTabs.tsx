"use client";

import type { TransactionsPageTab } from "@/lib/utils/recurringTransactionsData";
import { cn } from "@/lib/utils";

export interface TransactionsUnderlineTabOption {
  count: number | null;
  label: string;
  value: TransactionsPageTab;
}

interface TransactionsUnderlineTabsProps {
  activeTab: TransactionsPageTab;
  onTabChange: (tab: TransactionsPageTab) => void;
  tabs: readonly TransactionsUnderlineTabOption[];
}

export function TransactionsUnderlineTabs({
  activeTab,
  onTabChange,
  tabs,
}: TransactionsUnderlineTabsProps) {
  return (
    <div className="flex gap-6 border-b border-white/[0.06]">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.value;

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onTabChange(tab.value)}
            className={cn(
              "relative flex items-center gap-2 pb-3 text-sm font-medium transition-colors",
              isActive ? "text-white" : "text-slate-500 hover:text-slate-300"
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors",
                isActive
                  ? "bg-white/[0.10] text-white"
                  : "bg-white/[0.04] text-slate-500"
              )}
            >
              {tab.count ?? "…"}
            </span>
            {isActive && (
              <span className="absolute -bottom-px left-0 h-[2px] w-full rounded-full bg-white" />
            )}
          </button>
        );
      })}
    </div>
  );
}
