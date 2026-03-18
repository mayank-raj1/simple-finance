"use client";

import { Fragment, type MouseEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { format } from "date-fns";
import { CalendarIcon, ChevronRight, MoreHorizontal, Trash2 } from "lucide-react";
import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getIncomingReviewPrimaryIssue,
  getIncomingReviewStatus,
  getIncomingReviewTypeUpdate,
  isSelectableIncomingReviewItem,
} from "./incomingReviewPresentation";
import {
  IncomingReviewCategoryLabel,
  IncomingReviewStatusBadge,
  IncomingReviewTypeBadge,
  formatIncomingReviewAmount,
  getIncomingReviewCategoryName,
  getIncomingReviewIssueClassName,
} from "./incomingReviewUi";

interface IncomingReviewRowProps {
  animationDelayMs: number;
  categories: Category[];
  expanded: boolean;
  index: number;
  item: IncomingMessageReviewItem;
  loading: boolean;
  multipleSources: boolean;
  onDiscard: (incomingMessageId: string) => void;
  onOpenDetails: (incomingMessageId: string) => void;
  onToggleExpand: () => void;
  onUpdate: (
    incomingMessageId: string,
    updates: Partial<IncomingMessageReviewItem>
  ) => void;
}

function stopRowToggle(event: MouseEvent<HTMLElement> | ReactKeyboardEvent<HTMLElement>) {
  event.stopPropagation();
}

export function IncomingReviewRow({
  animationDelayMs,
  categories,
  expanded,
  index,
  item,
  loading,
  multipleSources,
  onDiscard,
  onOpenDetails,
  onToggleExpand,
  onUpdate,
}: IncomingReviewRowProps) {
  const status = getIncomingReviewStatus(item);
  const primaryIssue = getIncomingReviewPrimaryIssue(item);
  const categoryName = getIncomingReviewCategoryName(categories, item.categoryId);
  const availableCategories = categories.filter(
    (category) => category.classification === item.type && category.isActive
  );

  const handleAmountChange = (value: string) => {
    const nextAmount = Number.parseFloat(value);
    if (!Number.isFinite(nextAmount)) {
      return;
    }

    onUpdate(item.incomingMessageId, {
      amount:
        item.type === "income"
          ? -Math.round(Math.abs(nextAmount) * 100)
          : Math.round(Math.abs(nextAmount) * 100),
    });
  };

  return (
    <Fragment>
      <tr
        aria-expanded={expanded}
        onClick={onToggleExpand}
        className={cn(
          "incoming-review-row-reveal cursor-pointer transition-colors hover:bg-white/[0.025]",
          index % 2 === 0 ? "bg-white/[0.008]" : "bg-transparent",
          expanded && "bg-white/[0.03]"
        )}
        style={{ animationDelay: `${animationDelayMs}ms` }}
      >
        <td className="px-4 py-3 align-top sm:px-5">
          <div onClick={stopRowToggle} onKeyDown={stopRowToggle}>
            <Checkbox
              checked={item.selected}
              disabled={!isSelectableIncomingReviewItem(item) || loading}
              onCheckedChange={(checked) =>
                onUpdate(item.incomingMessageId, { selected: checked === true })
              }
              className="border-white/[0.12] bg-white/[0.03] data-[state=checked]:border-white/15 data-[state=checked]:bg-white data-[state=checked]:text-black"
            />
          </div>
        </td>
        <td className="min-w-[280px] py-3 pr-4 align-top">
          <div className="min-w-0">
            <p
              className={cn(
                "truncate text-sm font-medium",
                item.cleanedMerchant || item.name ? "text-white" : "italic text-slate-500"
              )}
            >
              {item.cleanedMerchant || item.name || "Unknown merchant"}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {primaryIssue ? (
                <span className={status === "fix" ? "text-red-300" : "text-amber-200"}>
                  {primaryIssue}
                </span>
              ) : (
                <span className="truncate text-slate-500">
                  {item.rawDescription || "Ready to import"}
                </span>
              )}
              {multipleSources && item.importSourceName && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="uppercase tracking-[0.18em] text-slate-500">
                    {item.importSourceName}
                  </span>
                </>
              )}
            </div>
          </div>
        </td>
        <td className="min-w-[150px] py-3 pr-4 align-top">
          <IncomingReviewCategoryLabel
            color={categories.find((category) => category.id === item.categoryId)?.color}
            name={categoryName}
          />
        </td>
        <td className="hidden py-3 pr-4 align-top text-xs text-slate-500 sm:table-cell">
          {Number.isNaN(item.date.getTime()) ? "Date required" : format(item.date, "MMM dd, yyyy")}
        </td>
        <td className="hidden py-3 pr-4 align-top md:table-cell">
          <IncomingReviewTypeBadge type={item.type} />
        </td>
        <td
          className={cn(
            "py-3 pr-3 text-right align-top text-sm font-semibold tabular-nums",
            item.type === "income" ? "text-emerald-300" : "text-white"
          )}
        >
          {formatIncomingReviewAmount(item)}
        </td>
        <td className="py-3 pr-4 align-top">
          <ChevronRight
            className={cn(
              "h-4 w-4 text-slate-500 transition-transform duration-200",
              expanded && "rotate-90"
            )}
          />
        </td>
      </tr>

      {expanded && (
        <tr className="border-b border-white/[0.06] bg-white/[0.015]">
          <td colSpan={7} className="p-0">
            <div className="dashboard-expand-in px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <IncomingReviewStatusBadge status={status} />
                <IncomingReviewTypeBadge type={item.type} />
                {item.importSourceName && (
                  <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300">
                    {item.importSourceName}
                  </span>
                )}
              </div>

              {(item.reviewIssues || []).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {(item.reviewIssues || []).map((issue, index) => (
                    <span
                      key={`${issue.field}-${index}`}
                      className={`rounded-full border px-2.5 py-1 text-xs ${getIncomingReviewIssueClassName(issue.severity)}`}
                    >
                      {issue.message}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,0.9fr))]">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                    Merchant
                  </label>
                  <Input
                    value={item.cleanedMerchant || item.name}
                    onChange={(event) =>
                      onUpdate(item.incomingMessageId, {
                        cleanedMerchant: event.target.value,
                        name: event.target.value,
                      })
                    }
                    onClick={stopRowToggle}
                    onKeyDown={stopRowToggle}
                    placeholder="Merchant"
                    className="border-white/10 bg-black/20 text-white"
                  />
                  <p className="truncate text-[10px] text-slate-500" title={item.rawDescription || item.name}>
                    {item.rawDescription || item.name}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                    Category
                  </label>
                  <Select
                    value={item.categoryId || "none"}
                    onValueChange={(value) =>
                      onUpdate(item.incomingMessageId, {
                        categoryId: value === "none" ? undefined : value,
                        ruleApplied: false,
                      })
                    }
                  >
                    <SelectTrigger
                      onClick={stopRowToggle}
                      className="border-white/10 bg-black/20 text-slate-100"
                    >
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent className="border-white/10 bg-[#0f1216] text-white">
                      <SelectItem value="none">No category</SelectItem>
                      {availableCategories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                    Type
                  </label>
                  <Select
                    value={item.type}
                    onValueChange={(value) =>
                      onUpdate(
                        item.incomingMessageId,
                        getIncomingReviewTypeUpdate(item, value as IncomingMessageReviewItem["type"], categories)
                      )
                    }
                  >
                    <SelectTrigger
                      onClick={stopRowToggle}
                      className="border-white/10 bg-black/20 text-slate-100"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-white/10 bg-[#0f1216] text-white">
                      <SelectItem value="income">Income</SelectItem>
                      <SelectItem value="expense">Expense</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                    Amount
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={(Math.abs(item.amount) / 100).toFixed(2)}
                    onChange={(event) => handleAmountChange(event.target.value)}
                    onClick={stopRowToggle}
                    onKeyDown={stopRowToggle}
                    className="border-white/10 bg-black/20 text-right text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                    Date
                  </label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={stopRowToggle}
                        className="w-full justify-start border-white/10 bg-black/20 text-slate-100 hover:bg-white/[0.05]"
                      >
                        <CalendarIcon className="h-4 w-4" />
                        {Number.isNaN(item.date.getTime()) ? "Set date" : format(item.date, "MMM dd, yyyy")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-auto border-white/10 bg-[#0f1216] p-0">
                      <Calendar
                        mode="single"
                        selected={item.date}
                        onSelect={(date) => date && onUpdate(item.incomingMessageId, { date })}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={(event) => {
                    stopRowToggle(event);
                    onOpenDetails(item.incomingMessageId);
                  }}
                  className="border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
                >
                  <MoreHorizontal className="h-4 w-4" />
                  Details
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={(event) => {
                    stopRowToggle(event);
                    onDiscard(item.incomingMessageId);
                  }}
                  disabled={loading}
                  className="border border-red-500/10 bg-red-500/5 text-red-300 hover:bg-red-500/10 hover:text-red-200"
                >
                  <Trash2 className="h-4 w-4" />
                  Discard
                </Button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}
