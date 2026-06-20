"use client";

import { useMemo, useState } from "react";
import { useSpendingByCategory } from "@/lib/hooks/useSpendingByCategory";
import { useBudget } from "@/lib/hooks/useBudget";
import { centsToDollars } from "@/lib/utils/money";
import {
  DashboardSectionHeader,
  DashboardSurface,
} from "@/components/design-system";

// Fallback colors for categories without one
const FALLBACK_COLORS = [
  "#bef264", // lime
  "#38bdf8", // sky
  "#f472b6", // pink
  "#fb923c", // orange
  "#a78bfa", // violet
  "#34d399", // emerald
  "#facc15", // yellow
  "#f87171", // red
];

interface SegmentData {
  name: string;
  value: number; // dollars
  color: string;
  percent: number;
}

interface CategoryBreakdownProps {
  monthDate: Date;
}

function formatCurrency(value: number) {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function CategoryBreakdown({ monthDate }: CategoryBreakdownProps) {
  const { categories, loading: catLoading } = useSpendingByCategory(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1
  );
  const { budget, loading: budgetLoading } = useBudget(monthDate);
  const [activeTab, setActiveTab] = useState<"expenses" | "budget">("expenses");

  const loading = catLoading || budgetLoading;

  const segments: SegmentData[] = useMemo(() => {
    if (activeTab === "expenses") {
      const total = categories.reduce((sum, category) => sum + category.total, 0);

      return categories
        .filter((category) => category.total > 0)
        .sort((left, right) => right.total - left.total)
        .map((category, index) => ({
          name: category.categoryName || "Other",
          value: centsToDollars(category.total),
          color: category.categoryColor || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
          percent: total > 0 ? (category.total / total) * 100 : 0,
        }));
    }

    if (!budget) {
      return [];
    }

    const allCategories = [
      ...budget.categories.fixed,
      ...budget.categories.variable,
      ...budget.categories.financial,
    ].filter((category) => category.budgeted > 0);

    const total = allCategories.reduce((sum, category) => sum + category.budgeted, 0);

    return allCategories
      .sort((left, right) => right.budgeted - left.budgeted)
      .map((category, index) => ({
        name: category.category.name,
        value: centsToDollars(category.budgeted),
        color: category.category.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
        percent: total > 0 ? (category.budgeted / total) * 100 : 0,
      }));
  }, [categories, budget, activeTab]);

  const displaySegments = useMemo(() => {
    return segments;
  }, [segments]);

  const totalValue = segments.reduce((sum, segment) => sum + segment.value, 0);

  const size = 186;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 73;
  const innerR = 63;
  const gapAngle = displaySegments.length > 1 ? 0.026 : 0;

  const arcs = useMemo(() => {
    if (displaySegments.length === 0) {
      return [];
    }

    const totalAngle = 2 * Math.PI - displaySegments.length * gapAngle;
    let current = -Math.PI / 2;

    return displaySegments.map((segment) => {
      const angle = (segment.percent / 100) * totalAngle;
      const startAngle = current + gapAngle / 2;
      const endAngle = startAngle + angle;
      current = endAngle + gapAngle / 2;

      const x1 = cx + outerR * Math.cos(startAngle);
      const y1 = cy + outerR * Math.sin(startAngle);
      const x2 = cx + outerR * Math.cos(endAngle);
      const y2 = cy + outerR * Math.sin(endAngle);
      const x3 = cx + innerR * Math.cos(endAngle);
      const y3 = cy + innerR * Math.sin(endAngle);
      const x4 = cx + innerR * Math.cos(startAngle);
      const y4 = cy + innerR * Math.sin(startAngle);
      const largeArc = angle > Math.PI ? 1 : 0;

      const d = [
        `M ${x1} ${y1}`,
        `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${x3} ${y3}`,
        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4} ${y4}`,
        "Z",
      ].join(" ");

      return { ...segment, d };
    });
  }, [displaySegments, cx, cy, outerR, innerR, gapAngle]);

  if (loading) {
    return (
      <DashboardSurface className="min-h-[400px] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#bef264]" />
      </DashboardSurface>
    );
  }

  const summaryLabel = activeTab === "expenses" ? "Spent this month" : "Budget this month";

  return (
    <DashboardSurface className="min-h-[400px] overflow-hidden" padding="none">
      <div className="border-b border-white/[0.08] px-5 py-5">
        <DashboardSectionHeader eyebrow="Category Breakdown" />
      </div>

      <div key={activeTab} className="animate-in fade-in-0 slide-in-from-bottom-2 px-0 pb-5 pt-2 duration-200">
        <div className="relative grid grid-cols-2 border-b border-white/[0.08]">
          {(["expenses", "budget"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-3 text-center text-[13px] font-medium tracking-[0.01em] transition-colors duration-200 ease-out ${
                activeTab === tab ? "text-white" : "text-white/72 hover:text-white"
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
          <div
            className="pointer-events-none absolute bottom-0 h-[2px] bg-[color:var(--dashboard-accent)] transition-all duration-200 ease-out"
            style={{
              left: activeTab === "expenses" ? 0 : "50%",
              width: "50%",
            }}
          />
        </div>

        <div className="flex flex-col items-center px-5 pt-7">
          <div className="relative flex items-center justify-center">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
              <circle
                cx={cx}
                cy={cy}
                r={(outerR + innerR) / 2}
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={outerR - innerR}
              />
              {arcs.map((arc) => (
                <path
                  key={arc.name}
                  d={arc.d}
                  fill={arc.color}
                  strokeLinecap="round"
                  className="transition-opacity duration-200 hover:opacity-85"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <p className="dashboard-metric-value text-[38px] leading-none text-white">
                {formatCurrency(totalValue)}
              </p>
              <p className="mt-1.5 text-[12px] text-white/78">{summaryLabel}</p>
            </div>
          </div>
        </div>

        <div className="mt-5 px-5">
            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              {displaySegments.length > 0 ? (
                displaySegments.map((segment, index) => (
                  <div
                    key={`${segment.name}-${index}`}
                    className={`dashboard-row-reveal flex flex-col gap-2 px-3.5 py-2.5 transition-colors duration-200 hover:bg-[color:var(--dashboard-row-hover)] ${
                    index === 0 ? "" : "border-t border-white/[0.06]"
                  }`}
                    style={{
                    animationDelay: `${index * 35}ms`,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: segment.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-4">
                        <p className="min-w-0 truncate text-[14px] tracking-[-0.02em] text-white">
                          <span className="font-medium">{segment.name}</span>
                          <span className="text-white/68">
                            {" "}
                            · {segment.percent.toFixed(segment.percent >= 10 ? 0 : 1)}% of{" "}
                            {activeTab === "expenses" ? "expenses" : "budget"}
                          </span>
                        </p>
                        <div className="dashboard-money shrink-0 text-right text-[15px] font-medium text-white">
                          {formatCurrency(segment.value)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(segment.percent, 2)}%`,
                        backgroundColor: segment.color,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="px-6 py-10 text-center text-sm dashboard-text-muted">
                No categories to show for this month.
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardSurface>
  );
}
