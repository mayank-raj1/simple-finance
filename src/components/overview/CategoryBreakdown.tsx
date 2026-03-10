"use client";

import { useMemo, useState } from "react";
import { useSpendingByCategory } from "@/lib/hooks/useSpendingByCategory";
import { useBudget } from "@/lib/hooks/useBudget";
import { centsToDollars } from "@/lib/utils/money";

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

export function CategoryBreakdown() {
    const now = new Date();
    const { categories, loading: catLoading } = useSpendingByCategory(
        now.getFullYear(),
        now.getMonth() + 1
    );
    const { budget, loading: budgetLoading } = useBudget();
    const [activeTab, setActiveTab] = useState<"expenses" | "budget">("expenses");

    const loading = catLoading || budgetLoading;

    // Build segment data from category spending
    const segments: SegmentData[] = useMemo(() => {
        if (activeTab === "expenses") {
            const total = categories.reduce((s, c) => s + c.total, 0);
            return categories
                .filter((c) => c.total > 0)
                .sort((a, b) => b.total - a.total)
                .map((c, i) => ({
                    name: c.categoryName || "Other",
                    value: centsToDollars(c.total),
                    color: c.categoryColor || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
                    percent: total > 0 ? (c.total / total) * 100 : 0,
                }));
        } else {
            // Budget tab - show budgeted amounts
            if (!budget) return [];
            const allCats = [
                ...budget.categories.fixed,
                ...budget.categories.variable,
                ...budget.categories.financial,
            ].filter((c) => c.budgeted > 0);

            const total = allCats.reduce((s, c) => s + c.budgeted, 0);
            return allCats
                .sort((a, b) => b.budgeted - a.budgeted)
                .map((c, i) => ({
                    name: c.category.name,
                    value: centsToDollars(c.budgeted),
                    color: c.category.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
                    percent: total > 0 ? (c.budgeted / total) * 100 : 0,
                }));
        }
    }, [categories, budget, activeTab]);

    const totalValue = segments.reduce((s, seg) => s + seg.value, 0);

    // SVG donut params
    const size = 200;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = 85;
    const innerR = 55;
    const gapAngle = 0.04; // radians gap between segments

    // Build donut arcs
    const arcs = useMemo(() => {
        if (segments.length === 0) return [];
        const totalAngle = 2 * Math.PI - segments.length * gapAngle;
        let current = -Math.PI / 2; // start at top

        return segments.map((seg) => {
            const angle = (seg.percent / 100) * totalAngle;
            const startAngle = current + gapAngle / 2;
            const endAngle = startAngle + angle;
            current = endAngle + gapAngle / 2;

            // Arc path using SVG A command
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
                `Z`,
            ].join(" ");

            return { ...seg, d };
        });
    }, [segments, cx, cy, outerR, innerR, gapAngle]);

    if (loading) {
        return (
            <div className="glass-card p-6 min-h-[400px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#bef264]" />
            </div>
        );
    }

    return (
        <div className="glass-card p-6 glass-hover hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
                <h3 className="text-xs uppercase tracking-[0.2em] text-[#9ca3af]">
                    Category Breakdown
                </h3>
            </div>

            {/* Tab toggle */}
            <div className="relative flex gap-0 border-b border-white/5 mb-6">
                {(["expenses", "budget"] as const).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 text-sm font-medium transition-colors duration-500 ease-out relative ${activeTab === tab ? "text-white" : "text-[#9ca3af] hover:text-white/70"
                            }`}
                    >
                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                ))}
                {/* Animated underline */}
                <div
                    className="absolute bottom-0 h-[2px] bg-[#bef264] transition-all duration-500 ease-out"
                    style={{
                        left: activeTab === "expenses" ? 0 : "50%",
                        width: "50%",
                    }}
                />
            </div>

            {/* Donut chart */}
            <div className="flex justify-center mb-6">
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                    {arcs.length > 0 ? (
                        arcs.map((arc, i) => (
                            <path
                                key={i}
                                d={arc.d}
                                fill={arc.color}
                                strokeLinecap="round"
                                className="transition-opacity duration-300 hover:opacity-80"
                            />
                        ))
                    ) : (
                        <circle
                            cx={cx}
                            cy={cy}
                            r={(outerR + innerR) / 2}
                            fill="none"
                            stroke="rgba(255,255,255,0.05)"
                            strokeWidth={outerR - innerR}
                        />
                    )}
                    {/* Center text */}
                    <text
                        x={cx}
                        y={cy - 6}
                        textAnchor="middle"
                        fill="white"
                        fontSize={22}
                        fontWeight="bold"
                        fontFamily="inherit"
                    >
                        ${totalValue.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                    </text>
                    <text
                        x={cx}
                        y={cy + 14}
                        textAnchor="middle"
                        fill="#9ca3af"
                        fontSize={10}
                        fontFamily="inherit"
                        style={{ textTransform: "uppercase", letterSpacing: "0.1em" }}
                    >
                        TOTAL {activeTab === "expenses" ? "SPENT" : "BUDGETED"}
                    </text>
                </svg>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-auto">
                {segments.slice(0, 6).map((seg, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                            <div
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: seg.color }}
                            />
                            <span className="text-[#9ca3af] truncate text-xs">{seg.name}</span>
                        </div>
                        <span className="text-white font-medium text-xs tabular-nums ml-2">
                            ${seg.value.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
