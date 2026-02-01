"use client";

import { Card, CardContent } from "@/components/ui/card";
import { NetWorthChart } from "@/components/charts/NetWorthChart";
import { NetWorthDisplay } from "@/components/networth/NetWorthDisplay";
import { PeriodSelector, TimeRange } from "@/components/shared/PeriodSelector";
import { useNetWorthHistory } from "@/lib/hooks/useNetWorthHistory";
import { TrendingUp } from "lucide-react";

export function NetWorthSection() {
  const { history, loading, timeRange, setTimeRange, summary } = useNetWorthHistory();

  if (loading) {
    return (
      <Card className="bg-container shadow-border-xs">
        <CardContent className="pt-6">
          <div className="h-[320px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Transform data for chart (expects value property)
  const chartData = history.map((point) => ({
    date: point.date,
    value: point.netWorth,
  }));

  const hasData = history.length > 0;

  // Get period label for NetWorthDisplay
  const getPeriodLabel = (range: TimeRange): string => {
    switch (range) {
      case "1M":
        return "this month";
      case "3M":
        return "last 3 months";
      case "6M":
        return "last 6 months";
      case "1Y":
        return "this year";
      case "ALL":
        return "all time";
      default:
        return "";
    }
  };

  return (
    <Card className="bg-container shadow-border-xs overflow-hidden">
      <CardContent className="p-0">
        {!hasData ? (
          <div className="h-[320px] flex flex-col items-center justify-center text-secondary">
            <TrendingUp className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">No data available yet</p>
            <p className="text-sm">Add transactions to see your net worth history</p>
          </div>
        ) : (
          <>
            {/* Hero Section: Net Worth Display + Period Selector */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 p-6 pb-4">
              {summary && (
                <NetWorthDisplay
                  netWorth={summary.current}
                  change={summary.change}
                  changePercent={summary.changePercent}
                  periodLabel={getPeriodLabel(timeRange)}
                />
              )}
              <PeriodSelector<TimeRange>
                value={timeRange}
                onChange={setTimeRange}
                variant="tabs"
                optionSet="timeRange"
              />
            </div>

            {/* Chart */}
            <div className="px-2 pb-4">
              <NetWorthChart data={chartData} currency="USD" height={256} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
