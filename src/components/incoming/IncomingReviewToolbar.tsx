"use client";

import type { IncomingReviewCounts, IncomingReviewFilter } from "./incomingReviewPresentation";
import { INCOMING_REVIEW_FILTERS } from "./incomingReviewPresentation";
import { TransactionsSearchInput } from "@/components/transactions/TransactionsSearchInput";
import { cn } from "@/lib/utils";
import { DashboardToolbar } from "@/components/design-system";
import { Button } from "@/components/ui/button";

interface IncomingReviewToolbarProps {
  counts: IncomingReviewCounts;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: IncomingReviewFilter) => void;
  search: string;
  statusFilter: IncomingReviewFilter;
}

const FILTER_LABELS: Record<IncomingReviewFilter, string> = {
  all: "All",
  ready: "Ready",
  review: "Review",
  fix: "Fix",
};

export function IncomingReviewToolbar({
  counts,
  onSearchChange,
  onStatusFilterChange,
  search,
  statusFilter,
}: IncomingReviewToolbarProps) {
  return (
    <DashboardToolbar>
      <div className="flex flex-wrap items-center gap-2">
        {INCOMING_REVIEW_FILTERS.map((filter) => {
          const isActive = statusFilter === filter;

          return (
            <Button
              key={filter}
              type="button"
              onClick={() => onStatusFilterChange(filter)}
              variant={isActive ? "dashboard-pill" : "dashboard-pill-subtle"}
              className={cn("h-8 px-3 text-xs", !isActive && "text-slate-400")}
            >
              <span>{FILTER_LABELS[filter]}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors",
                  isActive ? "bg-white/[0.10] text-white" : "bg-white/[0.04] text-slate-500"
                )}
              >
                {counts[filter]}
              </span>
            </Button>
          );
        })}
      </div>

      <TransactionsSearchInput
        className="w-full sm:w-auto"
        onChange={onSearchChange}
        placeholder="Search merchants, notes, or sources…"
        showClearButton
        value={search}
      />
    </DashboardToolbar>
  );
}
