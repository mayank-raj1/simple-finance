"use client";

import { useRef, useState, useCallback, useMemo, useEffect } from "react";
import * as d3 from "d3";
import { useAuth } from "@/contexts/AuthContext";
import { useIncome } from "@/lib/hooks/useIncome";
import { getTransactions } from "@/lib/services/transactionService";
import { Transaction } from "@/lib/types/transaction";
import { centsToDollars } from "@/lib/utils/money";

// ── Types ──────────────────────────────────────────────────

interface DailyPoint {
    day: number;
    date: Date;
    dailySpend: number; // dollars
    cumulative: number; // dollars
}

// ── Hook: build daily cumulative spend array ───────────────

function useDailySpend(year: number, month: number) {
    const { user } = useAuth();
    const [points, setPoints] = useState<DailyPoint[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetch() {
            if (!user) return;
            try {
                const start = new Date(year, month - 1, 1);
                const end = new Date(year, month, 0, 23, 59, 59);
                const txns = await getTransactions(
                    user.uid,
                    { startDate: start, endDate: end, type: "expense" },
                    10000
                );

                const daysInMonth = new Date(year, month, 0).getDate();
                const today = new Date();
                const maxDay =
                    year === today.getFullYear() && month === today.getMonth() + 1
                        ? today.getDate()
                        : daysInMonth;

                // Bucket spend by day
                const buckets: number[] = new Array(daysInMonth).fill(0);
                txns.forEach((t: Transaction) => {
                    const d = t.date.toDate();
                    const dayIndex = d.getDate() - 1;
                    if (dayIndex >= 0 && dayIndex < daysInMonth) {
                        buckets[dayIndex] += centsToDollars(t.amount);
                    }
                });

                let cum = 0;
                const result: DailyPoint[] = [];
                for (let i = 0; i < maxDay; i++) {
                    cum += buckets[i];
                    result.push({
                        day: i + 1,
                        date: new Date(year, month - 1, i + 1),
                        dailySpend: Math.round(buckets[i] * 100) / 100,
                        cumulative: Math.round(cum * 100) / 100,
                    });
                }
                setPoints(result);
            } catch (err) {
                console.error("Failed to build daily spend:", err);
            } finally {
                setLoading(false);
            }
        }
        fetch();
    }, [user, year, month]);

    return { points, loading };
}

// ── Main Component ─────────────────────────────────────────

export function PacingGraph() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const daysInMonth = new Date(year, month, 0).getDate();

    const { income } = useIncome();
    const budgetLimit = centsToDollars(income?.amount || 0);
    const { points, loading } = useDailySpend(year, month);

    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dims, setDims] = useState({ w: 800, h: 320 });
    const [hoverDay, setHoverDay] = useState<number | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    // Resize observer
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const ro = new ResizeObserver((entries) => {
            const { width } = entries[0].contentRect;
            setDims({ w: width, h: Math.min(320, width * 0.4) });
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Margins
    const margin = { top: 20, right: 24, bottom: 32, left: 0 };
    const innerW = dims.w - margin.left - margin.right;
    const innerH = dims.h - margin.top - margin.bottom;

    // Scales
    const xScale = useMemo(
        () => d3.scaleLinear().domain([1, daysInMonth]).range([0, innerW]),
        [daysInMonth, innerW]
    );

    const maxSpend = useMemo(
        () => Math.max(budgetLimit * 1.2, ...points.map((p) => p.cumulative)),
        [budgetLimit, points]
    );

    const yScale = useMemo(
        () => d3.scaleLinear().domain([0, maxSpend]).range([innerH, 0]),
        [maxSpend, innerH]
    );

    // Path generators
    const line = useMemo(
        () =>
            d3
                .line<DailyPoint>()
                .x((d) => xScale(d.day))
                .y((d) => yScale(d.cumulative))
                .curve(d3.curveCatmullRom.alpha(0.5)),
        [xScale, yScale]
    );

    const area = useMemo(
        () =>
            d3
                .area<DailyPoint>()
                .x((d) => xScale(d.day))
                .y0(innerH)
                .y1((d) => yScale(d.cumulative))
                .curve(d3.curveCatmullRom.alpha(0.5)),
        [xScale, yScale, innerH]
    );

    // Find the crossover point (where cumulative crosses budget)
    const crossoverDay = useMemo(() => {
        for (let i = 1; i < points.length; i++) {
            if (points[i].cumulative > budgetLimit && points[i - 1].cumulative <= budgetLimit) {
                return i + 1;
            }
        }
        return null;
    }, [points, budgetLimit]);

    // Split points for under/over budget coloring
    const { underPoints, overPoints } = useMemo(() => {
        if (!crossoverDay || crossoverDay > points.length) {
            const isOver = points.length > 0 && points[points.length - 1].cumulative > budgetLimit;
            return isOver
                ? { underPoints: [] as DailyPoint[], overPoints: points }
                : { underPoints: points, overPoints: [] as DailyPoint[] };
        }
        // We need to interpolate the exact crossover x position
        const under = points.slice(0, crossoverDay);
        const over = points.slice(crossoverDay - 1); // overlap at the cross point
        return { underPoints: under, overPoints: over };
    }, [points, crossoverDay, budgetLimit]);

    // Hovered point data
    const hoveredPoint = hoverDay ? points.find((p) => p.day === hoverDay) : null;
    const totalSpent = points.length > 0 ? points[points.length - 1].cumulative : 0;
    const displaySpent = hoveredPoint ? hoveredPoint.cumulative : totalSpent;
    const safeToSpend = Math.max(0, budgetLimit - displaySpent);
    const isOverBudget = displaySpent > budgetLimit;

    // Mouse handlers
    const handleMouseMove = useCallback(
        (e: React.MouseEvent<SVGSVGElement>) => {
            const svg = svgRef.current;
            if (!svg || points.length === 0) return;
            const rect = svg.getBoundingClientRect();
            const x = e.clientX - rect.left - margin.left;
            const day = Math.round(xScale.invert(x));
            const clampedDay = Math.max(1, Math.min(day, points.length));
            setHoverDay(clampedDay);
            setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        },
        [points, xScale, margin.left]
    );

    const handleMouseLeave = useCallback(() => {
        setHoverDay(null);
    }, []);

    // X-axis ticks
    const xTicks = useMemo(() => {
        const ticks = [1];
        const step = Math.ceil(daysInMonth / 4);
        for (let i = step; i < daysInMonth; i += step) ticks.push(i);
        if (ticks[ticks.length - 1] !== daysInMonth) ticks.push(daysInMonth);
        return ticks;
    }, [daysInMonth]);

    const monthName = new Date(year, month - 1).toLocaleString("en-US", {
        month: "long",
    });

    if (loading) {
        return (
            <div className="glass-card p-8 min-h-[420px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#bef264]" />
            </div>
        );
    }

    return (
        <div className="glass-card p-6 sm:p-8 glass-hover hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]">
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
                <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-[#9ca3af] mb-2">
                        Current Month Pacing
                    </p>
                    <p
                        className={`text-5xl sm:text-6xl font-bold tracking-tight ${isOverBudget ? "text-[#ef4444]" : "text-[#bef264]"
                            }`}
                    >
                        ${displaySpent.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                    </p>
                    {isOverBudget && (
                        <span className="inline-block mt-2 px-3 py-1 rounded-full border border-[#ef4444]/40 text-[#ef4444] text-xs font-medium">
                            Over Budget
                        </span>
                    )}
                    {!isOverBudget && budgetLimit > 0 && (
                        <p className="text-sm text-[#9ca3af] mt-2">
                            <span className="text-[#bef264] font-medium">
                                ${safeToSpend.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                            </span>{" "}
                            safe to spend
                        </p>
                    )}
                </div>
                <div className="text-right text-sm text-[#9ca3af]">
                    <p>{monthName} {year}</p>
                    {hoverDay && (
                        <p className="text-white font-medium">Day {hoverDay}</p>
                    )}
                </div>
            </div>

            {/* Chart */}
            <div ref={containerRef} className="w-full">
                <svg
                    ref={svgRef}
                    width={dims.w}
                    height={dims.h}
                    className="overflow-visible cursor-crosshair"
                    onMouseMove={handleMouseMove}
                    onMouseLeave={handleMouseLeave}
                >
                    <defs>
                        {/* Green gradient (under budget) */}
                        <linearGradient id="aero-green-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#bef264" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="#bef264" stopOpacity={0.02} />
                        </linearGradient>
                        {/* Red gradient (over budget) */}
                        <linearGradient id="aero-red-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} />
                        </linearGradient>
                    </defs>

                    <g transform={`translate(${margin.left}, ${margin.top})`}>
                        {/* Budget line */}
                        {budgetLimit > 0 && (
                            <>
                                <line
                                    x1={0}
                                    x2={innerW}
                                    y1={yScale(budgetLimit)}
                                    y2={yScale(budgetLimit)}
                                    stroke="rgba(255,255,255,0.2)"
                                    strokeWidth={1}
                                    strokeDasharray="6 4"
                                />
                                <text
                                    x={4}
                                    y={yScale(budgetLimit) - 6}
                                    fill="#9ca3af"
                                    fontSize={11}
                                    fontFamily="inherit"
                                >
                                    ${budgetLimit.toLocaleString()} Limit
                                </text>
                            </>
                        )}

                        {/* Area fills */}
                        {underPoints.length > 1 && (
                            <path
                                d={area(underPoints) || ""}
                                fill="url(#aero-green-fill)"
                            />
                        )}
                        {overPoints.length > 1 && (
                            <path
                                d={area(overPoints) || ""}
                                fill="url(#aero-red-fill)"
                            />
                        )}

                        {/* Lines */}
                        {underPoints.length > 1 && (
                            <path
                                d={line(underPoints) || ""}
                                fill="none"
                                stroke="#bef264"
                                strokeWidth={2.5}
                            />
                        )}
                        {overPoints.length > 1 && (
                            <path
                                d={line(overPoints) || ""}
                                fill="none"
                                stroke="#ef4444"
                                strokeWidth={2.5}
                            />
                        )}

                        {/* End dot */}
                        {points.length > 0 && (
                            <circle
                                cx={xScale(points[points.length - 1].day)}
                                cy={yScale(points[points.length - 1].cumulative)}
                                r={5}
                                fill={isOverBudget ? "#ef4444" : "#bef264"}
                                stroke="rgba(0,0,0,0.4)"
                                strokeWidth={2}
                            />
                        )}

                        {/* X-axis ticks */}
                        {xTicks.map((tick) => (
                            <text
                                key={tick}
                                x={xScale(tick)}
                                y={innerH + 22}
                                fill="#9ca3af"
                                fontSize={11}
                                textAnchor="middle"
                                fontFamily="inherit"
                            >
                                {String(tick).padStart(2, "0")}
                            </text>
                        ))}

                        {/* Hover crosshair + tooltip */}
                        {hoverDay && hoveredPoint && (
                            <>
                                <line
                                    x1={xScale(hoverDay)}
                                    x2={xScale(hoverDay)}
                                    y1={0}
                                    y2={innerH}
                                    stroke="rgba(255,255,255,0.15)"
                                    strokeWidth={1}
                                    strokeDasharray="4 3"
                                />
                                <circle
                                    cx={xScale(hoverDay)}
                                    cy={yScale(hoveredPoint.cumulative)}
                                    r={4}
                                    fill="white"
                                    stroke="rgba(0,0,0,0.5)"
                                    strokeWidth={2}
                                />
                            </>
                        )}
                    </g>
                </svg>

                {/* Floating tooltip */}
                {hoverDay && hoveredPoint && (
                    <div
                        className="glass-tooltip absolute pointer-events-none px-4 py-3 text-sm z-50"
                        style={{
                            left: Math.min(mousePos.x + 12, dims.w - 160),
                            top: mousePos.y - 80,
                        }}
                    >
                        <p className="text-[#9ca3af] text-xs mb-1">
                            {monthName} {hoverDay}
                        </p>
                        <p className="text-white font-semibold">
                            ${hoveredPoint.dailySpend.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                            })}{" "}
                            <span className="text-[#9ca3af] font-normal">today</span>
                        </p>
                        <p className="text-white font-semibold">
                            ${hoveredPoint.cumulative.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                            })}{" "}
                            <span className="text-[#9ca3af] font-normal">total</span>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
