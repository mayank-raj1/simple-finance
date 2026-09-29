"use client";

import { Fragment, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatMoney } from "@/lib/utils/money";
import {
  DashboardEmptyState,
  DashboardSurface,
  DashboardTable,
  DashboardTableHeadRow,
  DashboardTableSectionRow,
} from "@/components/design-system";
import { IncomingReviewDetailSheet } from "./IncomingReviewDetailSheet";
import { IncomingReviewRow } from "./IncomingReviewRow";
import { IncomingReviewSummary } from "./IncomingReviewSummary";
import { IncomingReviewToolbar } from "./IncomingReviewToolbar";
import {
  type IncomingReviewFilter,
  buildIncomingReviewPresentation,
  isSelectableIncomingReviewItem,
} from "./incomingReviewPresentation";

interface IncomingReviewWorkspaceProps {
  categories: Category[];
  items: IncomingMessageReviewItem[];
  loading: boolean;
  onApplyMerchantToAll: (incomingMessageId: string) => void;
  onDiscard: (incomingMessageId: string) => void;
  onImport: () => void;
  onUpdate: (
    incomingMessageId: string,
    updates: Partial<IncomingMessageReviewItem>
  ) => void;
}

function IncomingReviewWorkspaceSkeleton() {
  return (
    <div className="space-y-5">
      <DashboardSurface>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <DashboardSurface key={index} className="rounded-2xl" padding="sm" variant="soft">
              <div className="h-3 w-16 animate-pulse rounded bg-white/[0.06]" />
              <div className="mt-3 h-8 w-20 animate-pulse rounded bg-white/[0.06]" />
            </DashboardSurface>
          ))}
        </div>
      </DashboardSurface>

      <DashboardSurface padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-8 w-20 animate-pulse rounded-full bg-white/[0.06]" />
            ))}
          </div>
          <div className="h-9 w-full animate-pulse rounded-full bg-white/[0.06] sm:w-72" />
        </div>
      </DashboardSurface>

      <div className="overflow-hidden">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-4 first:border-t first:border-white/[0.06] sm:px-5"
          >
            <div className="h-4 w-4 animate-pulse rounded bg-white/[0.06]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-3 w-72 animate-pulse rounded bg-white/[0.04]" />
            </div>
            <div className="hidden h-4 w-20 animate-pulse rounded bg-white/[0.05] md:block" />
            <div className="hidden h-8 w-24 animate-pulse rounded-full bg-white/[0.06] md:block" />
            <div className="h-4 w-20 animate-pulse rounded bg-white/[0.06]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function IncomingReviewWorkspace({
  categories,
  items,
  loading,
  onApplyMerchantToAll,
  onDiscard,
  onImport,
  onUpdate,
}: IncomingReviewWorkspaceProps) {
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<IncomingReviewFilter>("all");

  const presentation = useMemo(
    () =>
      buildIncomingReviewPresentation({
        items,
        categories,
        search,
        statusFilter,
      }),
    [items, categories, search, statusFilter]
  );

  const detailItem = items.find((item) => item.incomingMessageId === detailItemId) || null;

  const handleSelectVisible = (selected: boolean) => {
    presentation.filteredSections.forEach((section) => {
      section.items.forEach((item) => {
        if (!isSelectableIncomingReviewItem(item)) {
          return;
        }

        onUpdate(item.incomingMessageId, { selected });
      });
    });
  };

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("all");
  };

  if (loading && items.length === 0) {
    return <IncomingReviewWorkspaceSkeleton />;
  }

  return (
    <>
      <div className="space-y-5" data-tour="incoming-workspace">
        <div data-tour="incoming-summary">
          <IncomingReviewSummary counts={presentation.counts} />
        </div>

        <IncomingReviewToolbar
          counts={presentation.counts}
          onSearchChange={setSearch}
          onStatusFilterChange={setStatusFilter}
          search={search}
          statusFilter={statusFilter}
        />

        <div className="pt-4" data-tour="incoming-list">
          {presentation.filteredCount === 0 ? (
            <DashboardEmptyState
              className="py-2"
              description="Adjust your search or filters to see more rows."
              icon={Search}
              title="No matching queued transactions"
            >
              <Button
                type="button"
                variant="dashboard-pill-subtle"
                onClick={handleClearFilters}
                className="mt-4"
              >
                Clear filters
              </Button>
            </DashboardEmptyState>
          ) : (
            <DashboardTable className="min-w-[760px]">
                  <thead>
                    <DashboardTableHeadRow className="border-y">
                      <th className="w-10 px-4 py-3 pr-3 font-medium sm:px-5">
                        <Checkbox
                          checked={presentation.allVisibleSelectableSelected}
                          disabled={presentation.visibleSelectableCount === 0 || loading}
                          indeterminate={presentation.someVisibleSelectableSelected}
                          onCheckedChange={(checked) => handleSelectVisible(checked === true)}
                          className="border-white/[0.12] bg-white/[0.03] data-[state=checked]:border-white/15 data-[state=checked]:bg-white data-[state=checked]:text-black"
                        />
                      </th>
                      <th className="py-3 pr-4 font-medium">Merchant</th>
                      <th className="py-3 pr-4 font-medium">Category</th>
                      <th className="hidden py-3 pr-4 font-medium sm:table-cell">Date</th>
                      <th className="hidden py-3 pr-4 font-medium md:table-cell">Type</th>
                      <th className="py-3 pr-3 text-right font-medium">Amount</th>
                      <th className="w-8 py-3 pr-4 font-medium" />
                    </DashboardTableHeadRow>
                  </thead>
                  <tbody>
                    {presentation.filteredSections.map((section, sectionIndex) => (
                      <Fragment key={section.key}>
                        {presentation.multipleSources && section.label && (
                          <DashboardTableSectionRow
                            className={sectionIndex > 0 ? "border-t border-white/[0.06]" : undefined}
                            colSpan={7}
                          >
                            {section.label}
                          </DashboardTableSectionRow>
                        )}
                        {section.items.map((item, rowIndex) => (
                          <IncomingReviewRow
                            key={item.incomingMessageId}
                            animationDelayMs={(sectionIndex * 6 + rowIndex) * 35}
                            categories={categories}
                            expanded={expandedItemId === item.incomingMessageId}
                            index={rowIndex}
                            item={item}
                            loading={loading}
                            multipleSources={presentation.multipleSources}
                            onDiscard={onDiscard}
                            onOpenDetails={setDetailItemId}
                            onToggleExpand={() =>
                              setExpandedItemId((current) =>
                                current === item.incomingMessageId ? null : item.incomingMessageId
                              )
                            }
                            onUpdate={onUpdate}
                          />
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
            </DashboardTable>
          )}
        </div>

        {presentation.counts.selected > 0 && (
          <DashboardSurface className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" padding="sm">
            <div className="space-y-1">
              <p className="text-sm text-slate-200">
                <span className="font-semibold text-white">{presentation.counts.selected}</span> selected
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-semibold text-white">
                  {formatMoney(presentation.counts.selectedTotal, "USD")}
                </span>
              </p>
            </div>
            <Button
              type="button"
              onClick={onImport}
              disabled={loading || presentation.counts.selected === 0}
              className="border border-emerald-300/25 bg-emerald-500/85 text-white shadow-[0_12px_30px_rgba(16,185,129,0.18)] hover:bg-emerald-400"
              variant="dashboard-pill"
            >
              Import Selected
            </Button>
          </DashboardSurface>
        )}
      </div>

      <IncomingReviewDetailSheet
        categories={categories}
        item={detailItem}
        loading={loading}
        onApplyMerchantToAll={onApplyMerchantToAll}
        onOpenChange={(open) => {
          if (!open) {
            setDetailItemId(null);
          }
        }}
        open={Boolean(detailItem)}
      />
    </>
  );
}
