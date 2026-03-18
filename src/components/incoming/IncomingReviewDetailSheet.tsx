"use client";

import { format } from "date-fns";
import { Repeat } from "lucide-react";
import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import {
  getCategoryDecisionExplanation,
  getImportDecisionSourceLabel,
  getImportMerchantSourceLabel,
  getMerchantDecisionExplanation,
} from "@/lib/utils/importTransparency";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  getIncomingReviewPrimaryIssue,
  getIncomingReviewStatus,
} from "./incomingReviewPresentation";
import {
  IncomingReviewStatusBadge,
  formatIncomingReviewAmount,
  getIncomingReviewCategoryName,
  getIncomingReviewIssueClassName,
} from "./incomingReviewUi";
import { DashboardSurface } from "@/components/design-system";

interface IncomingReviewDetailSheetProps {
  categories: Category[];
  item: IncomingMessageReviewItem | null;
  loading: boolean;
  onApplyMerchantToAll: (incomingMessageId: string) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

function getSourceSummary(item: IncomingMessageReviewItem, categories: Category[]) {
  const categoryDecision = item.categoryDecision;
  const merchantDecision = item.merchantDecision;

  return {
    categoryLine: categoryDecision
      ? getCategoryDecisionExplanation(item, (categoryId) =>
          getIncomingReviewCategoryName(categories, categoryId)
        )
      : "No category decision is available yet.",
    merchantLine: merchantDecision
      ? getMerchantDecisionExplanation(item)
      : "No merchant decision is available yet.",
    categorySource: getImportDecisionSourceLabel(categoryDecision?.finalSource || "none"),
    merchantSource: getImportMerchantSourceLabel(merchantDecision?.finalSource || "fallback"),
    categoryConfidence: categoryDecision?.finalConfidence ?? item.categorizationConfidence ?? 0,
    merchantConfidence: merchantDecision?.finalConfidence ?? 0,
  };
}

export function IncomingReviewDetailSheet({
  categories,
  item,
  loading,
  onApplyMerchantToAll,
  onOpenChange,
  open,
}: IncomingReviewDetailSheetProps) {
  if (!item) {
    return null;
  }

  const summary = getSourceSummary(item, categories);
  const status = getIncomingReviewStatus(item);
  const primaryIssue = getIncomingReviewPrimaryIssue(item);
  const reviewIssues = item.reviewIssues || [];

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent
        side="right"
        className="w-full gap-0 border-white/10 bg-[#0d1013] p-0 text-white sm:max-w-xl"
      >
        <SheetHeader className="border-b border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.12),transparent_40%),#111317] pr-14">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <IncomingReviewStatusBadge status={status} />
              {item.importSourceName && (
                <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-200">
                  {item.importSourceName}
                </span>
              )}
            </div>
            <div>
              <SheetTitle className="text-xl text-white">
                {item.cleanedMerchant || item.name}
              </SheetTitle>
              <SheetDescription className="mt-2 text-slate-400">
                {item.rawDescription || item.name}
              </SheetDescription>
            </div>
            {primaryIssue && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
                {primaryIssue}
              </div>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
          {reviewIssues.length > 0 && (
            <DashboardSurface className="rounded-2xl" padding="sm" variant="soft">
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                Review Notes
              </p>
              <div className="mt-3 space-y-2">
                {reviewIssues.map((issue, index) => (
                  <div
                    key={`${issue.field}-${index}`}
                    className={`rounded-xl border px-3 py-2 ${getIncomingReviewIssueClassName(issue.severity)}`}
                  >
                    {issue.message}
                  </div>
                ))}
              </div>
            </DashboardSurface>
          )}

          <section className="grid gap-4 sm:grid-cols-2">
            <DashboardSurface className="rounded-2xl" padding="sm" variant="soft">
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                Merchant Decision
              </p>
              <p className="mt-3 text-base text-white">{item.cleanedMerchant || item.name}</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">{summary.merchantLine}</p>
              <div className="mt-4 space-y-1 text-xs text-slate-400">
                <p>Source: {summary.merchantSource}</p>
                <p>Confidence: {summary.merchantConfidence.toFixed(2)}</p>
              </div>
            </DashboardSurface>

            <DashboardSurface className="rounded-2xl" padding="sm" variant="soft">
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
                Category Decision
              </p>
              <p className="mt-3 text-base text-white">
                {getIncomingReviewCategoryName(categories, item.categoryId)}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-400">{summary.categoryLine}</p>
              <div className="mt-4 space-y-1 text-xs text-slate-400">
                <p>Source: {summary.categorySource}</p>
                <p>Confidence: {summary.categoryConfidence.toFixed(2)}</p>
              </div>
            </DashboardSurface>
          </section>

          <DashboardSurface className="rounded-2xl" padding="sm" variant="soft">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
              Message Snapshot
            </p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] uppercase tracking-[0.18em] text-white/35">Date</dt>
                <dd className="mt-1 text-sm text-white">
                  {Number.isNaN(item.date.getTime()) ? "Date required" : format(item.date, "PPP")}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.18em] text-white/35">Amount</dt>
                <dd className="mt-1 text-sm text-white">{formatIncomingReviewAmount(item)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.18em] text-white/35">Type</dt>
                <dd className="mt-1 text-sm text-white">{item.type === "income" ? "Income" : "Expense"}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.18em] text-white/35">Parse Status</dt>
                <dd className="mt-1 text-sm capitalize text-white">
                  {item.parseStatus.replace("_", " ")}
                </dd>
              </div>
            </dl>
          </DashboardSurface>
        </div>

        <SheetFooter className="border-t border-white/10 bg-[#111317]">
          <Button
            type="button"
            variant="dashboard-pill-subtle"
            onClick={() => onApplyMerchantToAll(item.incomingMessageId)}
            disabled={loading}
            className="justify-between"
          >
            Apply merchant to matching rows
            <Repeat className="h-4 w-4" />
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
