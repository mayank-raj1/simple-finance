"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Category } from "@/lib/types/category";
import type {
  RecurringFrequency,
  RecurringTransaction,
  RecurringTransactionFormData,
  RecurringTransactionType,
} from "@/lib/types/recurring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type FormState = {
  name: string;
  type: RecurringTransactionType;
  amount: number;
  frequency: RecurringFrequency;
  startDate: string;
  dayOfMonth: string;
  categoryId: string;
  notes: string;
  isActive: boolean;
};

interface RecurringTransactionFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  initialData?: RecurringTransaction | null;
  onSubmit: (data: RecurringTransactionFormData) => Promise<void>;
}

const FREQUENCY_OPTIONS: readonly RecurringFrequency[] = [
  "weekly",
  "biweekly",
  "monthly",
  "yearly",
] as const;

function toDateInputValue(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function parseDateInput(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

function buildFormState(initialData?: RecurringTransaction | null): FormState {
  const startDate = initialData?.startDate?.toDate() ?? new Date();

  return {
    name: initialData?.name ?? "",
    type: initialData?.type ?? "expense",
    amount: initialData ? initialData.amount / 100 : 0,
    frequency: initialData?.frequency ?? "monthly",
    startDate: toDateInputValue(startDate),
    dayOfMonth: String(
      initialData?.dayOfMonth ?? Math.min(startDate.getDate(), 31)
    ),
    categoryId: initialData?.categoryId ?? "none",
    notes: initialData?.notes ?? "",
    isActive: initialData?.isActive ?? true,
  };
}

function formatFrequencyLabel(value: RecurringFrequency): string {
  switch (value) {
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Biweekly";
    case "monthly":
      return "Monthly";
    case "yearly":
      return "Yearly";
    default: {
      const exhaustive: never = value;
      throw new Error(`Unsupported recurring frequency: ${exhaustive}`);
    }
  }
}

export function RecurringTransactionFormSheet({
  open,
  onOpenChange,
  categories,
  initialData,
  onSubmit,
}: RecurringTransactionFormSheetProps) {
  const [formData, setFormData] = useState<FormState>(buildFormState(initialData));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setFormData(buildFormState(initialData));
      setSubmitting(false);
    }
  }, [initialData, open]);

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.classification === formData.type &&
          (category.isActive || category.id === formData.categoryId)
      ),
    [categories, formData.categoryId, formData.type]
  );

  const handleTypeChange = (nextType: RecurringTransactionType) => {
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      categoryId: "none",
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Recurring transaction name is required.");
      return;
    }

    if (formData.amount <= 0) {
      toast.error("Recurring transaction amount must be greater than zero.");
      return;
    }

    if (!formData.startDate) {
      toast.error("Start date is required.");
      return;
    }

    if (formData.frequency === "monthly") {
      const dayOfMonth = Number(formData.dayOfMonth);
      if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
        toast.error("Choose a valid day of month between 1 and 31.");
        return;
      }
    }

    setSubmitting(true);

    try {
      await onSubmit({
        name: formData.name.trim(),
        type: formData.type,
        amount: formData.amount,
        frequency: formData.frequency,
        startDate: parseDateInput(formData.startDate),
        dayOfMonth:
          formData.frequency === "monthly"
            ? Number(formData.dayOfMonth)
            : undefined,
        categoryId:
          formData.categoryId !== "none" ? formData.categoryId : undefined,
        notes: formData.notes.trim() || undefined,
        isActive: formData.isActive,
      });

      toast.success(
        initialData ? "Recurring schedule updated" : "Recurring schedule created"
      );
      onOpenChange(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to save recurring schedule.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-white/10 bg-[#0b0d10] text-white sm:max-w-xl"
      >
        <SheetHeader className="border-b border-white/8 px-6 py-5">
          <SheetTitle className="text-xl text-white">
            {initialData ? "Edit recurring schedule" : "Add recurring schedule"}
          </SheetTitle>
          <SheetDescription className="text-[#9ca3af]">
            Create repeating income or expense schedules that can generate
            transactions automatically.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <div className="space-y-6 px-6 py-6">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={formData.type === "expense" ? "default" : "outline"}
                className="justify-center"
                onClick={() => handleTypeChange("expense")}
              >
                Expense
              </Button>
              <Button
                type="button"
                variant={formData.type === "income" ? "default" : "outline"}
                className="justify-center"
                onClick={() => handleTypeChange("income")}
              >
                Income
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="recurring-name">Name</Label>
              <Input
                id="recurring-name"
                value={formData.name}
                placeholder="e.g., Rent or Payroll"
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    name: event.target.value,
                  }))
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recurring-amount">Amount</Label>
                <div className="relative">
                  <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-[#9ca3af]">
                    $
                  </span>
                  <Input
                    id="recurring-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount || ""}
                    className="pl-7"
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        amount: Number(event.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="recurring-frequency">Frequency</Label>
                <Select
                  value={formData.frequency}
                  onValueChange={(value: RecurringFrequency) =>
                    setFormData((prev) => ({
                      ...prev,
                      frequency: value,
                    }))
                  }
                >
                  <SelectTrigger id="recurring-frequency">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCY_OPTIONS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {formatFrequencyLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recurring-start-date">Start date</Label>
                <Input
                  id="recurring-start-date"
                  type="date"
                  value={formData.startDate}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      startDate: event.target.value,
                    }))
                  }
                />
              </div>

              {formData.frequency === "monthly" && (
                <div className="space-y-2">
                  <Label htmlFor="recurring-day-of-month">Day of month</Label>
                  <Input
                    id="recurring-day-of-month"
                    type="number"
                    min="1"
                    max="31"
                    value={formData.dayOfMonth}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        dayOfMonth: event.target.value,
                      }))
                    }
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="recurring-category">Category</Label>
              <Select
                value={formData.categoryId}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    categoryId: value,
                  }))
                }
              >
                <SelectTrigger id="recurring-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No category</SelectItem>
                  {filteredCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: category.color }}
                        />
                        {category.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="recurring-notes">Notes</Label>
              <Textarea
                id="recurring-notes"
                value={formData.notes}
                placeholder="Optional note for generated transactions"
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    notes: event.target.value,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white">Schedule active</p>
                <p className="text-xs text-[#9ca3af]">
                  Paused schedules stay saved but stop generating transactions.
                </p>
              </div>
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    isActive: checked,
                  }))
                }
              />
            </div>
          </div>

          <SheetFooter className="border-t border-white/8 bg-[#0b0d10] px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? initialData
                  ? "Saving..."
                  : "Creating..."
                : initialData
                  ? "Save changes"
                  : "Create schedule"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
