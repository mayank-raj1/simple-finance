"use client";

import { BudgetCategoryCalculation } from "@/lib/types/budget";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { BudgetProgressBar } from "./BudgetProgressBar";

interface BudgetCategoryRowProps {
  item: BudgetCategoryCalculation;
  editable?: boolean;
  onBudgetChange?: (categoryId: string, value: number) => void;
}

export function BudgetCategoryRow({
  item,
  editable = false,
  onBudgetChange,
}: BudgetCategoryRowProps) {
  return (
    <div className="min-w-0 space-y-2.5 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 transition-colors hover:bg-[color:var(--dashboard-row-hover)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.category.color }}
            />
            <p className="truncate text-sm font-medium text-white">{item.category.name}</p>
          </div>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {item.category.type}
          </p>
        </div>

        <div className="shrink-0 text-left sm:text-right">
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Spent / Budgeted
          </p>
          <p className="dashboard-money text-sm font-medium text-white">
            <MoneyDisplay amount={item.spent} /> /{" "}
            <MoneyDisplay amount={item.budgeted} className="text-muted-foreground" />
          </p>
        </div>
      </div>

      <BudgetProgressBar utilization={item.utilization} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {item.isOverBudget ? (
          <p className="min-w-0 text-xs text-danger">
            Over budget by <MoneyDisplay amount={item.spent - item.budgeted} />
          </p>
        ) : (
          <p className="min-w-0 text-xs text-muted-foreground">
            {(item.utilization * 100).toFixed(0)}% of budget used
          </p>
        )}

        {editable && onBudgetChange && (
          <input
            type="number"
            min={0}
            step="1"
            defaultValue={Math.round(item.budgeted / 100)}
            className="h-8 w-full rounded-lg border border-white/10 bg-white/[0.035] px-2 text-right text-sm text-white sm:w-28"
            onChange={(event) =>
              onBudgetChange(item.category.id, Math.max(0, Number(event.target.value || 0)))
            }
          />
        )}
      </div>
    </div>
  );
}
