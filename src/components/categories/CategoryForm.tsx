"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BudgetRole, CategoryFormData, CategoryType } from "@/lib/types/category";
import { IconPicker } from "./IconPicker";
import { ColorPicker } from "./ColorPicker";

interface CategoryFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Partial<CategoryFormData>;
  onSubmit: (data: CategoryFormData) => Promise<void>;
  existingNames?: string[];
}

const TYPE_OPTIONS: Array<{ value: CategoryType; label: string }> = [
  { value: "fixed", label: "Fixed" },
  { value: "variable", label: "Variable" },
  { value: "financial", label: "Financial" },
  { value: "income", label: "Income" },
  { value: "other", label: "Other" },
];

const ROLE_OPTIONS: Array<{ value: BudgetRole; label: string; description: string }> = [
  { value: "need", label: "Need", description: "Essential spending" },
  { value: "want", label: "Want", description: "Flexible spending" },
  { value: "saving", label: "Saving", description: "Transfers or investing" },
  { value: "income", label: "Income", description: "Money coming in" },
  { value: "ignore", label: "Ignore", description: "Exclude from budget coaching" },
];

const INITIAL_FORM: CategoryFormData = {
  name: "",
  color: "#3B82F6",
  icon: "tag",
  classification: "expense",
  type: "variable",
  budgetRole: "want",
  budgetAmount: 0,
  isActive: true,
};

export function CategoryForm({
  open,
  onOpenChange,
  initialData,
  onSubmit,
  existingNames = [],
}: CategoryFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>(INITIAL_FORM);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFormData({
      ...INITIAL_FORM,
      ...initialData,
      budgetAmount:
        initialData?.budgetAmount !== undefined
          ? Number(initialData.budgetAmount)
          : INITIAL_FORM.budgetAmount,
    });
  }, [initialData, open]);

  const editing = Boolean(initialData?.name);
  const normalizedExisting = useMemo(
    () => existingNames.map((name) => name.trim().toLowerCase()),
    [existingNames]
  );
  const initialName = (initialData?.name || "").trim().toLowerCase();

  const handleTypeChange = (type: CategoryType) => {
    setFormData((prev) => ({
      ...prev,
      type,
      classification: type === "income" ? "income" : "expense",
      budgetRole: type === "income" ? "income" : prev.budgetRole === "income" ? "want" : prev.budgetRole,
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }

    if (trimmedName.length > 50) {
      setError("Name cannot exceed 50 characters.");
      return;
    }

    const normalizedName = trimmedName.toLowerCase();
    const isDuplicate =
      normalizedExisting.includes(normalizedName) && normalizedName !== initialName;
    if (isDuplicate) {
      setError("A category with this name already exists.");
      return;
    }

    if ((formData.budgetAmount || 0) < 0) {
      setError("Budget amount cannot be negative.");
      return;
    }

    setLoading(true);
    try {
      await onSubmit({
        ...formData,
        name: trimmedName,
        budgetAmount: Number(formData.budgetAmount || 0),
      });
      onOpenChange(false);
    } catch (submitError) {
      console.error("Failed to save category:", submitError);
      setError("Failed to save category.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Category" : "New Category"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              placeholder="Category name"
              value={formData.name}
              onChange={(event) =>
                setFormData((prev) => ({ ...prev, name: event.target.value }))
              }
              maxLength={50}
            />
          </div>

          <div className="space-y-2">
            <Label>Type</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => handleTypeChange(value as CategoryType)}
              disabled={editing}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Budget Role</Label>
            <Select
              value={formData.budgetRole || "want"}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, budgetRole: value as BudgetRole }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="flex flex-col">
                      <span>{option.label}</span>
                      <span className="text-xs text-muted-foreground">{option.description}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="budget-amount">Budget Amount (Monthly)</Label>
            <Input
              id="budget-amount"
              type="number"
              min={0}
              step="1"
              value={formData.budgetAmount || 0}
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  budgetAmount: Math.max(0, Number(event.target.value || 0)),
                }))
              }
            />
          </div>

          <IconPicker
            value={formData.icon}
            onChange={(icon) => setFormData((prev) => ({ ...prev, icon }))}
          />

          <ColorPicker
            value={formData.color}
            onChange={(color) => setFormData((prev) => ({ ...prev, color }))}
          />

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : editing ? "Update" : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
