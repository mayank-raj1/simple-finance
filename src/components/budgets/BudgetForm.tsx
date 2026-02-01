"use client";

import { useState, useEffect } from "react";
import { Budget, BudgetFormData } from "@/lib/types/budget";
import { useCategories } from "@/lib/hooks/useCategories";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dollarsToCents, centsToDollars } from "@/lib/utils/money";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";

interface BudgetFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: BudgetFormData) => Promise<void>;
  budget?: Budget;
}

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - 1 + i);

export function BudgetForm({ open, onOpenChange, onSubmit, budget }: BudgetFormProps) {
  const { expenseCategories, loading: categoriesLoading } = useCategories();
  const [loading, setLoading] = useState(false);

  const currentMonth = new Date().getMonth() + 1;

  const [formData, setFormData] = useState<{
    month: number;
    year: number;
    expectedIncome: string;
    allocations: Record<string, string>; // categoryId -> amount in dollars
  }>({
    month: budget?.month || currentMonth,
    year: budget?.year || currentYear,
    expectedIncome: budget ? centsToDollars(budget.expectedIncome).toString() : "",
    allocations: {},
  });

  // Initialize allocations when budget or categories change
  useEffect(() => {
    if (budget) {
      const allocationsMap: Record<string, string> = {};
      budget.allocations.forEach((allocation) => {
        allocationsMap[allocation.categoryId] = centsToDollars(
          allocation.amount
        ).toString();
      });
      setFormData((prev) => ({ ...prev, allocations: allocationsMap }));
    }
  }, [budget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const allocations = Object.entries(formData.allocations)
        .filter(([_, amount]) => amount && parseFloat(amount) > 0)
        .map(([categoryId, amount]) => ({
          categoryId,
          amount: dollarsToCents(parseFloat(amount)),
        }));

      await onSubmit({
        month: formData.month,
        year: formData.year,
        expectedIncome: dollarsToCents(parseFloat(formData.expectedIncome) || 0),
        allocations,
      });

      onOpenChange(false);
    } catch (error) {
      console.error("Failed to save budget:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAllocationChange = (categoryId: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      allocations: {
        ...prev.allocations,
        [categoryId]: value,
      },
    }));
  };

  const totalAllocated = Object.values(formData.allocations).reduce(
    (sum, amount) => sum + (parseFloat(amount) || 0),
    0
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{budget ? "Edit Budget" : "Create Budget"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Month and Year */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Month</label>
              <Select
                value={formData.month.toString()}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, month: parseInt(value) }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((month) => (
                    <SelectItem key={month.value} value={month.value.toString()}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Year</label>
              <Select
                value={formData.year.toString()}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, year: parseInt(value) }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YEARS.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Expected Income */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Expected Income</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={formData.expectedIncome}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  expectedIncome: e.target.value,
                }))
              }
              required
            />
          </div>

          {/* Category Allocations */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Category Allocations</label>
              <div className="text-sm text-muted-foreground">
                Total: <MoneyDisplay amount={dollarsToCents(totalAllocated)} />
              </div>
            </div>

            {categoriesLoading ? (
              <p className="text-sm text-muted-foreground">Loading categories...</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto border rounded-md p-4">
                {expenseCategories.map((category) => (
                  <div
                    key={category.id}
                    className="flex items-center gap-3"
                  >
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: category.color }}
                    />
                    <label className="text-sm flex-1">{category.name}</label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      className="w-32"
                      value={formData.allocations[category.id] || ""}
                      onChange={(e) =>
                        handleAllocationChange(category.id, e.target.value)
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || categoriesLoading}>
              {loading ? "Saving..." : budget ? "Update Budget" : "Create Budget"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
