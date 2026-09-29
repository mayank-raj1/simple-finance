"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Plus, Upload } from "lucide-react";
import type { TransactionMonthOption } from "@/lib/hooks/useTransactionsScreenState";
import type {
  TransactionOverviewSegment,
  TransactionSummaryData,
} from "@/lib/utils/transactionPageData";
import { formatMoney } from "@/lib/utils/money";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DashboardSurface,
  DashboardToolbar,
} from "@/components/design-system";

interface TransactionsOverviewCardProps {
  loading: boolean;
  monthOptions: TransactionMonthOption[];
  onMonthChange: (key: string) => void;
  overviewSegments: TransactionOverviewSegment[];
  selectedMonthKey: string;
  summary: TransactionSummaryData;
}

function useAnimatedAmount(target: number, duration: number = 1000) {
  const [value, setValue] = useState(0);
  const frameRef = useRef<number>(0);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
      }

      const progress = Math.min(
        (timestamp - startTimeRef.current) / duration,
        1
      );
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * easedProgress));

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameRef.current);
  }, [duration, target]);

  return value;
}

function SummaryValue({
  amount,
  className,
}: {
  amount: number;
  className?: string;
}) {
  const animatedAmount = useAnimatedAmount(amount, 1100);

  return (
    <p className={className}>
      {formatMoney(animatedAmount, "USD")}
    </p>
  );
}

function GradientDivider() {
  return (
    <div className="hidden w-px self-stretch bg-gradient-to-b from-transparent via-white/[0.08] to-transparent sm:block" />
  );
}

export function TransactionsOverviewCard({
  loading,
  monthOptions,
  onMonthChange,
  overviewSegments,
  selectedMonthKey,
  summary,
}: TransactionsOverviewCardProps) {
  if (loading) {
    return (
      <DashboardSurface className="overflow-hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="h-10 w-40 animate-pulse rounded-full bg-white/[0.06]" />
          <div className="flex gap-2">
            <div className="h-10 w-24 animate-pulse rounded-full bg-white/[0.06]" />
            <div className="h-10 w-24 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-2">
              <div className="h-3 w-16 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-9 w-28 animate-pulse rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
        <div className="mt-5 h-3 animate-pulse rounded-full bg-white/[0.06]" />
      </DashboardSurface>
    );
  }

  const hasSegments = overviewSegments.length > 0;

  return (
    <TooltipProvider delayDuration={150}>
      <DashboardSurface className="overflow-hidden">
        <DashboardToolbar className="sm:items-center">
          <Select value={selectedMonthKey} onValueChange={onMonthChange}>
            <SelectTrigger variant="dashboard" className="w-full sm:w-[220px]">
              <SelectValue placeholder="Select month" />
            </SelectTrigger>
            <SelectContent variant="dashboard">
              {monthOptions.map((option) => (
                <SelectItem
                  key={option.key}
                  value={option.key}
                  variant="dashboard"
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="dashboard-pill-subtle"
              className="text-xs"
            >
              <Link href="/transactions/import">
                <Upload className="h-3.5 w-3.5" />
                Import
              </Link>
            </Button>
            <Button
              asChild
              variant="dashboard-pill"
              className="text-xs"
            >
              <Link href="/transactions/new">
                <Plus className="h-3.5 w-3.5" />
                Add
              </Link>
            </Button>
          </div>
        </DashboardToolbar>

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-0">
          <div className="flex-1 space-y-1">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">
              Income
            </p>
            <SummaryValue
              amount={summary.income}
              className="dashboard-metric-value text-4xl leading-none text-white"
            />
          </div>
          <GradientDivider />
          <div className="flex-1 space-y-1 sm:pl-6">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">
              Expenses
            </p>
            <SummaryValue
              amount={summary.expenses}
              className="dashboard-metric-value text-4xl leading-none text-white"
            />
          </div>
          <GradientDivider />
          <div className="flex-1 space-y-1 sm:pl-6">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">
              Net
            </p>
            <SummaryValue
              amount={summary.netSavings}
              className={`dashboard-metric-value text-4xl leading-none ${
                summary.netSavings < 0 ? "text-[color:var(--dashboard-negative)]" : "text-[color:var(--dashboard-positive)]"
              }`}
            />
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {hasSegments ? (
            <>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.04]">
                {overviewSegments.map((segment, index) => (
                  <Tooltip key={segment.name}>
                    <TooltipTrigger asChild>
                      <div
                        className="cursor-pointer transition-opacity duration-200 hover:opacity-100"
                        style={{
                          width: `${segment.percent}%`,
                          backgroundColor: segment.color,
                          opacity: 0.75,
                          borderTopLeftRadius: index === 0 ? 9999 : 0,
                          borderBottomLeftRadius: index === 0 ? 9999 : 0,
                          borderTopRightRadius:
                            index === overviewSegments.length - 1 ? 9999 : 0,
                          borderBottomRightRadius:
                            index === overviewSegments.length - 1 ? 9999 : 0,
                        }}
                      />
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={8}
                      className="dashboard-tooltip text-[11px] text-white"
                    >
                      <span className="font-semibold">{segment.name}</span>
                      <span className="ml-2 text-slate-400">
                        {formatMoney(segment.amount, "USD")}
                      </span>
                      <span className="ml-1.5 text-slate-500">
                        {segment.percent}%
                      </span>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {overviewSegments.map((segment) => (
                  <span
                    key={segment.name}
                    className="flex items-center gap-1.5 text-[11px] text-slate-500"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: segment.color }}
                    />
                    {segment.name}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-full border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
              No expense activity in this month yet.
            </div>
          )}
        </div>
      </DashboardSurface>
    </TooltipProvider>
  );
}
