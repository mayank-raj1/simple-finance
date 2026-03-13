"use client";

import { useMemo, useState } from "react";
import { PacingGraph } from "@/components/overview/PacingGraph";
import { CategoryBreakdown } from "@/components/overview/CategoryBreakdown";
import { MerchantAnalytics } from "@/components/overview/MerchantAnalytics";
import { RecurringCalendar } from "@/components/overview/RecurringCalendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

export default function OverviewPage() {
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
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Overview
        </h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            value={format(selectedMonth, "yyyy-MM")}
            onValueChange={(value) => {
              const nextMonth = monthOptions.find((option) => option.key === value)?.value;
              if (nextMonth) {
                setSelectedMonth(nextMonth);
              }
            }}
          >
            <SelectTrigger className="glass-card-sm h-10 w-full border-white/10 bg-white/[0.03] px-4 text-white hover:bg-white/[0.05] sm:min-w-[180px] sm:w-auto">
              <SelectValue placeholder="Select month" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b0d10] text-white">
              {monthOptions.map((option) => (
                <SelectItem key={option.key} value={option.key} className="focus:bg-white/5">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Link
            href="/transactions/new"
            className="glass-card-sm flex items-center justify-center gap-2 px-4 py-2 text-sm text-[#9ca3af] transition-colors duration-500 ease-out hover:text-white sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            New Entry
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto] lg:items-stretch">
        <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1">
          <PacingGraph key={format(selectedMonth, "yyyy-MM")} monthDate={selectedMonth} />
        </div>

        <div className="order-2 min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:h-full">
          <CategoryBreakdown monthDate={selectedMonth} />
        </div>

        <div className="order-3 grid grid-cols-1 gap-6 min-w-0 lg:col-start-1 lg:row-start-2 lg:grid-cols-2">
          <div className="min-w-0">
            <MerchantAnalytics monthDate={selectedMonth} />
          </div>
          <div className="min-w-0">
            <RecurringCalendar monthDate={selectedMonth} />
          </div>
        </div>
      </div>
    </div>
  );
}
