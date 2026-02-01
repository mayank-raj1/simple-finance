"use client";

import { ParsedTransaction } from "@/lib/types/import";
import { Category } from "@/lib/types/category";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Sparkles } from "lucide-react";
import { format } from "date-fns";

interface ImportRowProps {
  transaction: ParsedTransaction;
  categories: Category[];
  onUpdate: (id: string, updates: Partial<ParsedTransaction>) => void;
  onRemove: (id: string) => void;
}

export function ImportRow({
  transaction,
  categories,
  onUpdate,
  onRemove,
}: ImportRowProps) {
  // Filter categories based on transaction type
  const filteredCategories = categories.filter(
    (cat) => cat.classification === transaction.type
  );

  // Convert cents to dollars for display
  const displayAmount = Math.abs(transaction.amount) / 100;

  const handleAmountChange = (value: string) => {
    const amount = parseFloat(value);
    if (!isNaN(amount)) {
      // Convert back to cents, maintain sign based on type
      const cents =
        transaction.type === "expense"
          ? Math.round(Math.abs(amount) * 100)
          : -Math.round(Math.abs(amount) * 100);
      onUpdate(transaction.id, { amount: cents });
    }
  };

  return (
    <tr className={`border-b border-secondary hover:bg-container-hover ${transaction.ruleApplied ? 'bg-blue-950/20' : ''}`}>
      <td className="py-3 px-4">
        <input
          type="checkbox"
          checked={transaction.selected}
          onChange={(e) => onUpdate(transaction.id, { selected: e.target.checked })}
          className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
        />
      </td>
      <td className="py-3 px-4 text-sm text-secondary whitespace-nowrap">
        {format(transaction.date, "MMM dd, yyyy")}
      </td>
      <td className="py-3 px-4">
        <Input
          value={transaction.name}
          onChange={(e) => onUpdate(transaction.id, { name: e.target.value })}
          className="w-full min-w-[200px]"
        />
      </td>
      <td className="py-3 px-4">
        <Input
          type="number"
          step="0.01"
          value={displayAmount.toFixed(2)}
          onChange={(e) => handleAmountChange(e.target.value)}
          className="w-24 text-right"
        />
      </td>
      <td className="py-3 px-4">
        <Badge
          variant={transaction.type === "income" ? "default" : "destructive"}
          className={
            transaction.type === "income"
              ? "bg-green-500 hover:bg-green-600"
              : "bg-red-500 hover:bg-red-600"
          }
        >
          {transaction.type === "income" ? "Income" : "Expense"}
        </Badge>
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <Select
            value={transaction.categoryId || ""}
            onValueChange={(value) =>
              onUpdate(transaction.id, { categoryId: value || undefined, ruleApplied: false })
            }
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {filteredCategories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {transaction.ruleApplied && (
            <span title="Category set by rule">
              <Sparkles className="h-4 w-4 text-blue-500" />
            </span>
          )}
        </div>
      </td>
      <td className="py-3 px-4">
        <button
          onClick={() => onRemove(transaction.id)}
          className="text-slate-400 hover:text-red-500 transition-colors"
          aria-label="Remove transaction"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </td>
    </tr>
  );
}
