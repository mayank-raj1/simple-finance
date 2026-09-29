"use client";

import { useMemo, useState } from "react";
import { PacingGraph } from "@/components/overview/PacingGraph";
import { CategoryBreakdown } from "@/components/overview/CategoryBreakdown";
import { IncomingReviewBanner } from "@/components/overview/IncomingReviewBanner";
import { MerchantAnalytics } from "@/components/overview/MerchantAnalytics";
import { RecurringCalendar } from "@/components/overview/RecurringCalendar";
import { useIncomingReviewStatus } from "@/contexts/IncomingReviewStatusContext";
import { DashboardPageHeader } from "@/components/design-system";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";

export default function OverviewPage() {
  const { summary, hasPendingItems } = useIncomingReviewStatus();
  const [selectedMonth, setSelectedMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const monthOptions = useMemo(() => {
    const currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    return Array.from({ length: 12 }, (_, index) => {
      const value = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() - index,
        1
      );

      return {
        key: format(value, "yyyy-MM"),
        label: format(value, "MMMM yyyy"),
        value,
      };
    });
  }, []);

  return (
    <div className="space-y-6">
      {hasPendingItems && (
        <div data-tour="incoming-banner">
          <IncomingReviewBanner summary={summary} />
        </div>
      )}

      <div className="flex items-center justify-between gap-3" data-tour="overview-header">
        <DashboardPageHeader
          className="min-w-0 flex-1"
          title="Overview"
          description="Spending pace, category mix, merchants, and upcoming bills"
        />
        <div className="w-[168px] shrink-0 sm:w-auto" data-tour="month-picker">
          <Select
            value={format(selectedMonth, "yyyy-MM")}
            onValueChange={(value) => {
              const nextMonth = monthOptions.find((option) => option.key === value)?.value;
              if (nextMonth) {
                setSelectedMonth(nextMonth);
              }
            }}
          >
            <SelectTrigger
              variant="dashboard"
              className="w-[168px] sm:min-w-[180px] sm:w-auto"
            >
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
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto] lg:items-stretch">
        <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1" data-tour="pacing-graph">
          <PacingGraph key={format(selectedMonth, "yyyy-MM")} monthDate={selectedMonth} />
        </div>

        <div className="order-2 min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-start" data-tour="category-breakdown">
          <CategoryBreakdown monthDate={selectedMonth} />
        </div>

        <div className="order-3 grid grid-cols-1 gap-6 min-w-0 lg:col-start-1 lg:row-start-2 lg:grid-cols-2">
          <div className="min-w-0" data-tour="merchant-analytics">
            <MerchantAnalytics monthDate={selectedMonth} />
          </div>
          <div className="min-w-0" data-tour="recurring-calendar">
            <RecurringCalendar monthDate={selectedMonth} />
          </div>
        </div>
      </div>
    </div>
  );
}
