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
import { Trash2, Sparkles, Repeat } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

interface ImportRowProps {
  transaction: ParsedTransaction;
  categories: Category[];
  onUpdate: (id: string, updates: Partial<ParsedTransaction>) => void;
  onRemove: (id: string) => void;
  onApplyMerchantToAll: (id: string) => void;
}

function getTierBadge(tier: ParsedTransaction["categorizationTier"]) {
  if (tier === "green") {
    return <Badge className="bg-green-600 hover:bg-green-600">Green</Badge>;
  }
  if (tier === "yellow") {
    return <Badge className="bg-amber-500 hover:bg-amber-500">Yellow</Badge>;
  }
  return <Badge variant="destructive">Red</Badge>;
}

export function ImportRow({
  transaction,
  categories,
  onUpdate,
  onRemove,
  onApplyMerchantToAll,
}: ImportRowProps) {
  const filteredCategories = categories.filter(
    (category) => category.classification === transaction.type && category.isActive
  );

  const displayAmount = Math.abs(transaction.amount) / 100;

  const handleAmountChange = (value: string) => {
    const amount = parseFloat(value);
    if (!Number.isFinite(amount)) return;

    const cents =
      transaction.type === "expense"
        ? Math.round(Math.abs(amount) * 100)
        : -Math.round(Math.abs(amount) * 100);
    onUpdate(transaction.id, { amount: cents });
  };

  return (
    <tr
      className={`border-b border-secondary hover:bg-container-hover ${
        transaction.ruleApplied ? "bg-blue-950/20" : ""
      }`}
    >
      <td className="py-3 px-4 align-top">
        <input
          type="checkbox"
          checked={transaction.selected}
          onChange={(event) =>
            onUpdate(transaction.id, { selected: event.target.checked })
          }
          className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
        />
      </td>
      <td className="py-3 px-4 text-sm text-secondary whitespace-nowrap align-top">
        {format(transaction.date, "MMM dd, yyyy")}
      </td>
      <td className="py-3 px-4 align-top">
        <div className="space-y-2 min-w-[260px]">
          <Input
            value={transaction.cleanedMerchant || transaction.name}
            onChange={(event) =>
              onUpdate(transaction.id, {
                cleanedMerchant: event.target.value,
                name: event.target.value,
              })
            }
            placeholder="Merchant"
          />
          <p className="text-xs text-muted-foreground truncate" title={transaction.rawDescription || transaction.name}>
            Raw: {transaction.rawDescription || transaction.name}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onApplyMerchantToAll(transaction.id)}
            className="h-7"
          >
            <Repeat className="mr-2 h-3 w-3" />
            Apply To All
          </Button>
        </div>
      </td>
      <td className="py-3 px-4 align-top">
        <Input
          type="number"
          step="0.01"
          value={displayAmount.toFixed(2)}
          onChange={(event) => handleAmountChange(event.target.value)}
          className="w-24 text-right"
        />
      </td>
      <td className="py-3 px-4 align-top">
        <Badge
          variant={transaction.type === "income" ? "default" : "destructive"}
          className={
            transaction.type === "income"
              ? "bg-green-500 hover:bg-green-500"
              : "bg-red-500 hover:bg-red-500"
          }
        >
          {transaction.type === "income" ? "Income" : "Expense"}
        </Badge>
      </td>
      <td className="py-3 px-4 align-top">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {getTierBadge(transaction.categorizationTier)}
            <span className="text-xs text-muted-foreground">
              {(transaction.categorizationConfidence || 0).toFixed(2)}
            </span>
            {transaction.ruleApplied && (
              <span title="Rule override applied">
                <Sparkles className="h-4 w-4 text-blue-500" />
              </span>
            )}
          </div>
          <Select
            value={transaction.categoryId || "none"}
            onValueChange={(value) =>
              onUpdate(transaction.id, {
                categoryId: value === "none" ? undefined : value,
                ruleApplied: false,
              })
            }
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No category</SelectItem>
              {filteredCategories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </td>
      <td className="py-3 px-4 align-top">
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
