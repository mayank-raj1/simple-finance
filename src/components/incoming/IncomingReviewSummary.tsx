"use client";

import type { IncomingReviewCounts } from "./incomingReviewPresentation";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { DashboardSurface } from "@/components/design-system";

interface IncomingReviewSummaryProps {
  counts: IncomingReviewCounts;
}

const STRIPE_COLORS = {
  ready: "bg-emerald-400",
  review: "bg-amber-400",
  fix: "bg-red-400",
} as const;

function buildStripeGroups(counts: Pick<IncomingReviewCounts, "ready" | "review" | "fix">) {
  return [
    { key: "ready" as const, label: "Ready", count: counts.ready },
    { key: "review" as const, label: "Review", count: counts.review },
    { key: "fix" as const, label: "Needs Fix", count: counts.fix },
  ].filter((group) => group.count > 0);
}

export function IncomingReviewSummary({ counts }: IncomingReviewSummaryProps) {
  const groups = buildStripeGroups(counts);
  const hasGroups = groups.length > 0;
  const totalItems = groups.reduce((acc, g) => acc + g.count, 0);

  return (
    <TooltipProvider delayDuration={150}>
      <DashboardSurface padding="sm">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="dashboard-eyebrow shrink-0 text-slate-400">QUEUE OVERVIEW</p>
            
            <div className="flex items-center gap-2 shrink-0 text-sm md:gap-3">
              <span className="text-slate-400 hidden sm:inline-block">Total</span>
              <span className="font-semibold tracking-tight text-white tabular-nums sm:text-base">
                {formatMoney(counts.selectedTotal, "USD")}
              </span>
              <span className="text-xs text-slate-500">
                ({counts.selected} selected)
              </span>
            </div>
          </div>
          
          {hasGroups ? (
            <div className="flex flex-col gap-3 pb-1">
              {/* Segmented Progress Bar */}
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/5">
                {groups.map((group) => {
                  const percentage = (group.count / totalItems) * 100;
                  return (
                    <Tooltip key={group.key}>
                      <TooltipTrigger asChild>
                        <div
                          className={cn(
                            "h-full cursor-pointer transition-all hover:brightness-110",
                            STRIPE_COLORS[group.key]
                          )}
                          style={{ width: `${percentage}%` }}
                        />
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        sideOffset={8}
                        className="dashboard-tooltip text-[11px] text-white"
                      >
                        <span className="font-semibold">{group.label}</span>
                        <span className="ml-2 text-slate-400">
                          {group.count} transactions
                        </span>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
              
              {/* Legend */}
              <div className="flex items-center gap-5 text-sm">
                {groups.map((group) => (
                  <div key={group.key} className="flex items-center gap-2 text-slate-300">
                    <span 
                      className={cn(
                        "h-2.5 w-2.5 rounded-[3px] shadow-sm",
                        STRIPE_COLORS[group.key]
                      )} 
                    /> 
                    <span>
                      <strong className="font-medium text-white">{group.count}</strong> {group.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-2.5 w-full rounded-full border border-white/[0.06] bg-white/[0.03]" />
          )}
        </div>
      </DashboardSurface>
    </TooltipProvider>
  );
}
