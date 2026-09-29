"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TransactionFormData } from "@/lib/types/transaction";
import { CategoryFormData } from "@/lib/types/category";
import { useCategories } from "@/lib/hooks/useCategories";
import { useImportSources } from "@/lib/hooks/useImportSources";
import { useTags } from "@/lib/hooks/useTags";
import { TagSelect } from "@/components/tags/TagSelect";
import { CategoryForm } from "@/components/categories/CategoryForm";
import { toast } from "sonner";
import { format } from "date-fns";

interface TransactionFormProps {
  initialData?: Partial<TransactionFormData>;
  onSubmit: (
    data: TransactionFormData,
    categoryName?: string,
    categoryColor?: string,
    importSourceName?: string
  ) => Promise<void>;
  submitLabel?: string;
}

export function TransactionForm({
  initialData,
  onSubmit,
  submitLabel = "Add Transaction",
}: TransactionFormProps) {
  const router = useRouter();
  const { categories, addCategory } = useCategories();
  const { sources } = useImportSources();
  const { tags } = useTags();
  const [loading, setLoading] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);

  const [formData, setFormData] = useState<TransactionFormData>({
    name: initialData?.name || "",
    amount: initialData?.amount || 0,
    date: initialData?.date || new Date(),
    type: initialData?.type || "expense",
    categoryId: initialData?.categoryId || "",
    tagIds: initialData?.tagIds || [],
    notes: initialData?.notes || "",
    importSourceId: initialData?.importSourceId || "",
  });

  // Filter categories based on transaction type
  const filteredCategories = categories.filter(
    (c) =>
      c.isActive &&
      c.classification === (formData.type === "income" ? "income" : "expense")
  );

  const existingCategoryNames = categories.map((category) => category.name);

  const quickCategoryInitialData: Partial<CategoryFormData> = {
    type: formData.type === "income" ? "income" : "variable",
    classification: formData.type === "income" ? "income" : "expense",
    budgetRole: formData.type === "income" ? "income" : "want",
    budgetAmount: 0,
    isActive: true,
  };

  const handleQuickCreateCategory = async (data: CategoryFormData) => {
    const categoryId = await addCategory(data);
    setFormData((prev) => ({ ...prev, categoryId }));
    toast.success("Category created and selected");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Please enter a description");
      return;
    }

    if (formData.amount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setLoading(true);
    try {
      const category = categories.find((c) => c.id === formData.categoryId);
      const source = sources.find((s) => s.id === formData.importSourceId);

      await onSubmit(
        formData,
        category?.name,
        category?.color,
        source?.name
      );

      toast.success("Transaction saved");
      router.push("/transactions");
    } catch (error) {
      console.error("Failed to save transaction:", error);
      toast.error("Failed to save transaction");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Transaction Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Transaction Type */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={formData.type === "expense" ? "default" : "outline"}
              className="flex-1"
              onClick={() =>
                setFormData((prev) => ({ ...prev, type: "expense", categoryId: "" }))
              }
            >
              Expense
            </Button>
            <Button
              type="button"
              variant={formData.type === "income" ? "default" : "outline"}
              className="flex-1"
              onClick={() =>
                setFormData((prev) => ({ ...prev, type: "income", categoryId: "" }))
              }
            >
              Income
            </Button>
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                $
              </span>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                className="pl-7"
                value={formData.amount || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    amount: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="name">Description</Label>
            <Input
              id="name"
              placeholder="e.g., Grocery shopping"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>

          {/* Date */}
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={format(formData.date, "yyyy-MM-dd")}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  date: new Date(e.target.value),
                }))
              }
            />
          </div>

          {/* Category */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="category">Category</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setCategoryDialogOpen(true)}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                New Category
              </Button>
            </div>
            <Select
              value={formData.categoryId}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, categoryId: value }))
              }
            >
              <SelectTrigger id="category">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {filteredCategories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      {category.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Import Source (optional) */}
          {sources.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="importSource">Import Source (optional)</Label>
              <Select
                value={formData.importSourceId || "none"}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    importSourceId: value === "none" ? "" : value,
                  }))
                }
              >
                <SelectTrigger id="importSource">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {sources.map((source) => (
                    <SelectItem key={source.id} value={source.id}>
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Tags */}
          <TagSelect
            selectedTagIds={formData.tagIds}
            onChange={(tagIds) =>
              setFormData((prev) => ({ ...prev, tagIds }))
            }
            tags={tags}
          />

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any additional notes..."
              value={formData.notes}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, notes: e.target.value }))
              }
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : submitLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>

      <CategoryForm
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        initialData={quickCategoryInitialData}
        onSubmit={handleQuickCreateCategory}
        existingNames={existingCategoryNames}
      />
    </form>
  );
}
