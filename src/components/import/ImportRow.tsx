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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { CircleHelp, Repeat, Sparkles, Trash2, CalendarIcon, AlertTriangle } from "lucide-react";
import {
  getCategoryDecisionExplanation,
  getImportDecisionSourceLabel,
  getImportMerchantSourceLabel,
  getMerchantDecisionExplanation,
} from "@/lib/utils/importTransparency";
import { hasBlockingParsedTransactionIssues } from "@/lib/utils/parsedTransactionReview";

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

function getSourceBadgeClass(source: string): string {
  switch (source) {
    case "manual":
      return "border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-100";
    case "rule":
      return "border-emerald-400/30 bg-emerald-500/10 text-emerald-100";
    case "memory":
      return "border-sky-400/30 bg-sky-500/10 text-sky-100";
    case "ai":
      return "border-violet-400/30 bg-violet-500/10 text-violet-100";
    case "default":
      return "border-amber-400/30 bg-amber-500/10 text-amber-100";
    case "none":
      return "border-slate-400/30 bg-slate-500/10 text-slate-200";
    default:
      return "border-white/10 bg-white/5 text-slate-200";
  }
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
  const getCategoryName = (categoryId: string | null) =>
    categories.find((category) => category.id === categoryId)?.name || null;
  const merchantDecision = transaction.merchantDecision;
  const categoryDecision = transaction.categoryDecision;
  const merchantExplanation = getMerchantDecisionExplanation(transaction);
  const categoryExplanation = getCategoryDecisionExplanation(transaction, getCategoryName);
  const finalCategorySource = categoryDecision?.finalSource || "none";
  const finalMerchantSource = merchantDecision?.finalSource || "fallback";
  const finalConfidence =
    categoryDecision?.finalConfidence ?? transaction.categorizationConfidence ?? 0;
  const reviewIssues = transaction.reviewIssues || [];
  const hasBlockingIssues = hasBlockingParsedTransactionIssues(reviewIssues);
  const issueTone = hasBlockingIssues ? "text-red-300" : "text-amber-200";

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

  const handleDateChange = (date: Date | undefined) => {
    if (!date) {
      return;
    }

    onUpdate(transaction.id, { date });
  };

  const handleTypeChange = (value: "income" | "expense") => {
    const nextAmount =
      value === "income"
        ? -Math.abs(transaction.amount)
        : Math.abs(transaction.amount);

    onUpdate(transaction.id, {
      type: value,
      amount: nextAmount,
    });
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
          disabled={hasBlockingIssues}
          className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
        />
      </td>
      <td className="py-3 px-4 text-sm text-secondary whitespace-nowrap align-top">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-[150px] justify-start text-left font-normal">
              <CalendarIcon className="mr-2 h-4 w-4" />
              {Number.isNaN(transaction.date.getTime())
                ? "Set date"
                : format(transaction.date, "MMM dd, yyyy")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar mode="single" selected={transaction.date} onSelect={handleDateChange} initialFocus />
          </PopoverContent>
        </Popover>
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
        <Select value={transaction.type} onValueChange={handleTypeChange}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="expense">Expense</SelectItem>
          </SelectContent>
        </Select>
      </td>
      <td className="py-3 px-4 align-top">
        <div className="space-y-3 min-w-[280px]">
          {reviewIssues.length > 0 && (
            <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2">
              <div className={`mb-1 flex items-center gap-2 text-xs font-medium ${issueTone}`}>
                <AlertTriangle className="h-3.5 w-3.5" />
                {hasBlockingIssues ? "Needs fixes before import" : "Review notes"}
              </div>
              <div className="space-y-1">
                {reviewIssues.slice(0, 2).map((issue, index) => (
                  <p key={`${issue.field}-${index}`} className={`text-xs ${issueTone}`}>
                    {issue.message}
                  </p>
                ))}
                {reviewIssues.length > 2 && (
                  <p className="text-xs text-muted-foreground">
                    +{reviewIssues.length - 2} more note{reviewIssues.length - 2 !== 1 ? "s" : ""}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {getTierBadge(categoryDecision?.finalTier || transaction.categorizationTier)}
            <Badge variant="outline" className={getSourceBadgeClass(finalCategorySource)}>
              Category {getImportDecisionSourceLabel(finalCategorySource)}
            </Badge>
            <Badge variant="outline" className={getSourceBadgeClass(finalMerchantSource)}>
              Merchant {getImportMerchantSourceLabel(finalMerchantSource)}
            </Badge>
            {transaction.ruleApplied && (
              <span title="Rule override applied">
                <Sparkles className="h-4 w-4 text-emerald-400" />
              </span>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-200">{categoryExplanation}</p>
            <p className="text-xs text-muted-foreground">{merchantExplanation}</p>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Confidence {finalConfidence.toFixed(2)}</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                  <CircleHelp className="mr-1 h-3.5 w-3.5" />
                  Details
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80 space-y-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    Raw Description
                  </p>
                  <p className="mt-1 text-sm">{transaction.rawDescription || transaction.name}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      Merchant
                    </p>
                    <p className="mt-1 text-sm">
                      Suggested: {merchantDecision?.suggestedCleanedMerchant || transaction.name}
                    </p>
                    <p className="text-sm">
                      Final: {merchantDecision?.finalCleanedMerchant || transaction.name}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {getImportMerchantSourceLabel(
                        merchantDecision?.suggestedSource || "fallback"
                      )} suggestion, {getImportMerchantSourceLabel(finalMerchantSource)} final
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      Category
                    </p>
                    <p className="mt-1 text-sm">
                      Suggested:{" "}
                      {getCategoryName(categoryDecision?.suggestedCategoryId || null) || "None"}
                    </p>
                    <p className="text-sm">
                      Final: {getCategoryName(categoryDecision?.finalCategoryId || null) || "None"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {getImportDecisionSourceLabel(
                        categoryDecision?.suggestedSource || "none"
                      )} suggestion, {getImportDecisionSourceLabel(finalCategorySource)} final
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950/40 p-3 text-xs text-muted-foreground">
                  <p>Suggested confidence: {(categoryDecision?.suggestedConfidence || 0).toFixed(2)}</p>
                  <p>Final confidence: {(categoryDecision?.finalConfidence || 0).toFixed(2)}</p>
                </div>
              </PopoverContent>
            </Popover>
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
