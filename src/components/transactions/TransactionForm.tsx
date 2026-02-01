"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { Account } from "@/lib/types/account";
import { Category } from "@/lib/types/category";
import { useAccounts } from "@/lib/hooks/useAccounts";
import { useCategories } from "@/lib/hooks/useCategories";
import { useTags } from "@/lib/hooks/useTags";
import { TagSelect } from "@/components/tags/TagSelect";
import { toast } from "sonner";
import { format } from "date-fns";

interface TransactionFormProps {
  initialData?: Partial<TransactionFormData>;
  onSubmit: (
    data: TransactionFormData,
    categoryName?: string,
    categoryColor?: string,
    accountName?: string
  ) => Promise<void>;
  submitLabel?: string;
}

export function TransactionForm({
  initialData,
  onSubmit,
  submitLabel = "Add Transaction",
}: TransactionFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const { tags } = useTags();
  const [loading, setLoading] = useState(false);

  const defaultAccountId = searchParams.get("accountId") || "";

  const [formData, setFormData] = useState<TransactionFormData>({
    accountId: initialData?.accountId || defaultAccountId,
    name: initialData?.name || "",
    amount: initialData?.amount || 0,
    date: initialData?.date || new Date(),
    type: initialData?.type || "expense",
    categoryId: initialData?.categoryId || "",
    tagIds: initialData?.tagIds || [],
    notes: initialData?.notes || "",
  });

  // Filter categories based on transaction type
  const filteredCategories = categories.filter(
    (c) => c.classification === (formData.type === "income" ? "income" : "expense")
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.accountId) {
      toast.error("Please select an account");
      return;
    }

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
      const account = accounts.find((a) => a.id === formData.accountId);
      const category = categories.find((c) => c.id === formData.categoryId);

      await onSubmit(
        formData,
        category?.name,
        category?.color,
        account?.name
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

          {/* Account */}
          <div className="space-y-2">
            <Label htmlFor="account">Account</Label>
            <Select
              value={formData.accountId}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, accountId: value }))
              }
            >
              <SelectTrigger id="account">
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {account.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            <Label htmlFor="category">Category</Label>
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
    </form>
  );
}
