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
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: item.category.color }}
            />
            <p className="font-medium">{item.category.name}</p>
          </div>
          <p className="text-xs text-muted-foreground">{item.category.type}</p>
        </div>

        <div className="text-right">
          <p className="text-xs text-muted-foreground">Spent / Budgeted</p>
          <p className="text-sm font-medium">
            <MoneyDisplay amount={item.spent} /> /{" "}
            <MoneyDisplay amount={item.budgeted} className="text-muted-foreground" />
          </p>
        </div>
      </div>

      <BudgetProgressBar utilization={item.utilization} />

      <div className="flex items-center justify-between">
        {item.isOverBudget ? (
          <p className="text-xs text-red-600">
            Over budget by <MoneyDisplay amount={item.spent - item.budgeted} />
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            {(item.utilization * 100).toFixed(0)}% of budget used
          </p>
        )}

        {editable && onBudgetChange && (
          <input
            type="number"
            min={0}
            step="1"
            defaultValue={Math.round(item.budgeted / 100)}
            className="h-8 w-28 rounded-md border bg-background px-2 text-right text-sm"
            onChange={(event) =>
              onBudgetChange(item.category.id, Math.max(0, Number(event.target.value || 0)))
            }
          />
        )}
      </div>
    </div>
  );
}
