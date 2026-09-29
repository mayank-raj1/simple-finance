"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ReferenceDot,
    ReferenceLine,
    XAxis,
    YAxis,
} from "recharts";
import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import {
    ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";
import {
    DashboardSectionHeader,
    DashboardSurface,
} from "@/components/design-system";
import { useAnimatedValue } from "@/lib/hooks/useAnimatedValue";
import { centsToDollars } from "@/lib/utils/money";
import { PacingChartPoint } from "./pacingGraphData";
import { usePacingGraphData } from "./usePacingGraphData";

interface PacingGraphProps {
    monthDate: Date;
}

interface ChartInteractionState {
    activeLabel?: string | number;
    activePayload?: Array<{ payload?: PacingChartPoint }>;
    isTooltipActive?: boolean;
}

const TOOLTIP_ORDER: Record<string, number> = {
    currentDailySpendCents: 0,
    currentCumulativeCents: 1,
    previousCumulativeCents: 2,
};

function isTouchCapableDevice(): boolean {
    if (typeof window === "undefined") {
        return false;
    }

    return (
        window.matchMedia("(pointer: coarse)").matches ||
        navigator.maxTouchPoints > 0
    );
}

function formatWholeCurrency(cents: number): string {
    return `$${centsToDollars(cents).toLocaleString("en-US", {
        maximumFractionDigits: 0,
    })}`;
}

function formatDetailedCurrency(cents: number): string {
    return `$${centsToDollars(cents).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function getActivePoint(state?: ChartInteractionState): PacingChartPoint | null {
    const payloadEntry = state?.activePayload?.find((entry) => entry.payload);
    return payloadEntry?.payload ?? null;
}

function getPointFromLabel(
    activeLabel: string | number | undefined,
    chartData: readonly PacingChartPoint[]
): PacingChartPoint | null {
    if (activeLabel === undefined) {
        return null;
    }

    const normalizedLabel =
        typeof activeLabel === "number"
            ? String(activeLabel).padStart(2, "0")
            : activeLabel;

    return chartData.find((point) => point.dayLabel === normalizedLabel) ?? null;
}

function getInteractionPoint(
    state: ChartInteractionState | undefined,
    chartData: readonly PacingChartPoint[]
): PacingChartPoint | null {
    // Recharts hover is most reliable when keyed by the active x-axis label.
    return (
        getPointFromLabel(state?.activeLabel, chartData) ??
        getActivePoint(state)
    );
}

function isInspectablePoint(
    point: PacingChartPoint | null,
    isCurrentMonth: boolean,
    currentLastDay: number | null
): point is PacingChartPoint {
    if (!point) {
        return false;
    }

    if (!isCurrentMonth || currentLastDay === null) {
        return true;
    }

    return point.day <= currentLastDay;
}

export function PacingGraph({ monthDate }: PacingGraphProps) {
    const { data, loading, error } = usePacingGraphData(monthDate);
    const chartRootRef = useRef<HTMLDivElement>(null);
    const chartId = useId().replace(/:/g, "");
    const [hoveredDay, setHoveredDay] = useState<number | null>(null);
    const [lockedDay, setLockedDay] = useState<number | null>(null);
    const [interactionResetKey, setInteractionResetKey] = useState(0);
    const isTouchDevice = isTouchCapableDevice();

    useEffect(() => {
        if (!isTouchDevice || lockedDay === null) {
            return;
        }

        // Touch taps stay locked until the user taps outside the chart.
        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target;

            if (!(target instanceof Node)) {
                return;
            }

            if (chartRootRef.current && !chartRootRef.current.contains(target)) {
                setLockedDay(null);
                setInteractionResetKey((current) => current + 1);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, [isTouchDevice, lockedDay]);

    const activeDay = lockedDay ?? hoveredDay;

    const activePoint = useMemo(() => {
        if (!data || activeDay === null) {
            return null;
        }

        return data.chartData.find((point) => point.day === activeDay) ?? null;
    }, [activeDay, data]);

    const monthLabel = monthDate.toLocaleString("en-US", { month: "long" });
    const previousMonthDate = new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1);
    const previousMonthLabel = previousMonthDate.toLocaleString("en-US", { month: "long" });

    const currentSeriesColor = data?.summary.isOverBudget ? "#e05c4a" : "#ffffff";

    const chartConfig = useMemo(
        () =>
            ({
                currentDailySpendCents: {
                    label: "Daily spend",
                    color: currentSeriesColor,
                },
                currentCumulativeCents: {
                    label: "Running total",
                    color: currentSeriesColor,
                },
                previousCumulativeCents: {
                    label: "Last month total",
                    color: "#9d9993",
                },
                limit: {
                    label: "Limit",
                    color: "rgba(255,255,255,0.18)",
                },
            }) satisfies ChartConfig,
        [currentSeriesColor]
    );

    const helperToneClass =
        data?.summary.helperTone === "negative"
            ? "text-[color:var(--dashboard-negative)]"
            : data?.summary.helperTone === "positive"
                ? "text-[color:var(--dashboard-accent)]"
                : "dashboard-text-muted";
    const headlineToneClass = data?.summary.isOverBudget
        ? "text-[color:var(--dashboard-negative)]"
        : "text-[color:var(--dashboard-accent)]";
    const animatedTotalSpent = useAnimatedValue(data?.summary.totalSpentCents ?? 0, {
        duration: 1100,
    });
    const animatedHelperValue = useAnimatedValue(
        data?.summary.helperValueCents ?? 0,
        {
            duration: 900,
        }
    );

    const handleChartMove = (state: ChartInteractionState) => {
        if (!data || isTouchDevice || lockedDay !== null) {
            return;
        }

        const point = state.isTooltipActive
            ? getInteractionPoint(state, data.chartData)
            : null;
        setHoveredDay(
            isInspectablePoint(point, data.isCurrentMonth, data.currentLastDay)
                ? point.day
                : null
        );
    };

    const handleChartLeave = () => {
        if (!isTouchDevice && lockedDay === null) {
            setHoveredDay(null);
        }
    };

    const handleChartClick = (state: ChartInteractionState) => {
        if (!data || !isTouchDevice) {
            return;
        }

        const point = getInteractionPoint(state, data.chartData);
        if (!isInspectablePoint(point, data.isCurrentMonth, data.currentLastDay)) {
            return;
        }

        if (lockedDay === point.day) {
            setLockedDay(null);
            setInteractionResetKey((current) => current + 1);
            return;
        }

        setLockedDay(point.day);
    };

    if (loading) {
        return (
            <DashboardSurface className="min-h-[420px] items-center justify-center" padding="lg">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#bef264]" />
            </DashboardSurface>
        );
    }

    if (error || !data) {
        return (
            <DashboardSurface className="min-h-[320px] items-center justify-center" padding="lg">
                <p className="text-sm dashboard-text-muted">Unable to load pacing data.</p>
            </DashboardSurface>
        );
    }

    return (
        <DashboardSurface
            className="animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
            padding="lg"
            ref={chartRootRef}
        >
            <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <DashboardSectionHeader eyebrow="Monthly Pacing" className="mb-2" />
                    <p
                        className={`dashboard-metric-value text-5xl leading-none sm:text-6xl lg:text-7xl ${headlineToneClass}`}
                    >
                        {formatWholeCurrency(animatedTotalSpent)}
                    </p>
                    {data.summary.helperLabel && data.summary.helperValueCents !== null && (
                        <p className="mt-2 text-sm dashboard-text-muted">
                            <span className={`font-medium ${helperToneClass}`}>
                            {formatWholeCurrency(animatedHelperValue)}
                            </span>{" "}
                            {data.summary.helperLabel}
                        </p>
                    )}
                </div>
                <DashboardSurface
                    className="text-left text-xs dashboard-text-muted lg:text-right"
                    padding="sm"
                    variant="soft"
                >
                    <div className="flex flex-wrap items-center gap-4 text-xs lg:justify-end">
                        <span className="inline-flex items-center gap-2">
                            <span
                                className="h-px w-5 rounded-full"
                                style={{ backgroundColor: currentSeriesColor }}
                            />
                            {monthLabel}
                        </span>
                        {data.hasPreviousMonthData && (
                            <span className="inline-flex items-center gap-2">
                                <span className="h-px w-5 border-t-2 border-dashed border-[#9d9993]/80" />
                                {previousMonthLabel}
                            </span>
                        )}
                    </div>
                </DashboardSurface>
            </div>

            <ChartContainer
                key={`${monthDate.getFullYear()}-${monthDate.getMonth()}-${interactionResetKey}`}
                id={`overview-pacing-${chartId}`}
                config={chartConfig}
                className="h-[220px] w-full sm:h-[260px] lg:h-[300px]"
            >
                <AreaChart
                    data={data.chartData}
                    margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
                    onMouseMove={handleChartMove}
                    onMouseLeave={handleChartLeave}
                    onClick={isTouchDevice ? handleChartClick : undefined}
                >
                    <defs>
                        <linearGradient id={`${chartId}-current-fill`} x1="0" y1="0" x2="0" y2="1">
                            <stop
                                offset="5%"
                                stopColor="var(--color-currentCumulativeCents)"
                                stopOpacity={0.35}
                            />
                            <stop
                                offset="95%"
                                stopColor="var(--color-currentCumulativeCents)"
                                stopOpacity={0.04}
                            />
                        </linearGradient>
                    </defs>

                    <CartesianGrid vertical={false} />
                    <XAxis
                        dataKey="dayLabel"
                        axisLine={false}
                        tickLine={false}
                        minTickGap={26}
                        tickMargin={10}
                        tick={{ fill: "#9d9993", fontSize: 11 }}
                    />
                    <YAxis hide domain={[0, data.yAxisMaxCents]} />

                    {data.summary.budgetLimitCents > 0 && (
                        <ReferenceLine
                            y={data.summary.budgetLimitCents}
                            stroke="var(--color-limit)"
                            strokeDasharray="6 4"
                            ifOverflow="extendDomain"
                            label={{
                                value: `${formatWholeCurrency(data.summary.budgetLimitCents)} Limit`,
                                position: "insideTopLeft",
                                fill: "#9d9993",
                                fontSize: 11,
                            }}
                        />
                    )}

                    {/* Keep the inspected day obvious without re-enabling Recharts focus states. */}
                    {activePoint && (
                        <ReferenceLine
                            x={activePoint.dayLabel}
                            stroke="rgba(255,255,255,0.14)"
                            strokeDasharray="4 6"
                        />
                    )}

                    <Area
                        dataKey="currentDailySpendCents"
                        type="monotone"
                        fill="transparent"
                        stroke="transparent"
                        strokeWidth={0}
                        isAnimationActive={false}
                        connectNulls
                        activeDot={false}
                    />

                    {data.hasPreviousMonthData && (
                        <Area
                            dataKey="previousCumulativeCents"
                            type="monotone"
                            fill="transparent"
                            stroke="var(--color-previousCumulativeCents)"
                            strokeWidth={2}
                            strokeDasharray="6 6"
                            isAnimationActive={false}
                            connectNulls
                            dot={false}
                            activeDot={false}
                        />
                    )}

                    <Area
                        dataKey="currentCumulativeCents"
                        type="monotone"
                        fill={`url(#${chartId}-current-fill)`}
                        stroke="var(--color-currentCumulativeCents)"
                        strokeWidth={2.5}
                        isAnimationActive={false}
                        connectNulls
                        dot={false}
                        activeDot={false}
                    />

                    {data.currentLastDay !== null &&
                        activePoint?.day !== data.currentLastDay && (
                        <ReferenceDot
                            x={String(data.currentLastDay).padStart(2, "0")}
                            y={data.summary.totalSpentCents}
                            r={5}
                            fill={currentSeriesColor}
                            stroke="rgba(0,0,0,0.45)"
                            strokeWidth={2}
                            ifOverflow="extendDomain"
                        />
                    )}

                    {activePoint?.currentCumulativeCents !== null &&
                        activePoint?.currentCumulativeCents !== undefined && (
                            <ReferenceDot
                                x={activePoint.dayLabel}
                                y={activePoint.currentCumulativeCents}
                                r={6}
                                fill={currentSeriesColor}
                                stroke="#f8fafc"
                                strokeWidth={2.5}
                                ifOverflow="extendDomain"
                            />
                        )}

                    {activePoint?.previousCumulativeCents !== null &&
                        activePoint?.previousCumulativeCents !== undefined && (
                            <ReferenceDot
                                x={activePoint.dayLabel}
                                y={activePoint.previousCumulativeCents}
                                r={5}
                                fill="#9d9993"
                                stroke="#f8fafc"
                                strokeWidth={2}
                                ifOverflow="extendDomain"
                            />
                        )}

                    <ChartTooltip
                        cursor={false}
                        trigger={isTouchDevice ? "click" : "hover"}
                        itemSorter={(item) =>
                            TOOLTIP_ORDER[String(item.dataKey ?? item.name ?? "")] ?? 99
                        }
                        content={({ active, payload, label }) => {
                            const point = getInteractionPoint(
                                {
                                activeLabel: label,
                                activePayload: payload?.map((entry) => ({
                                    payload: entry.payload as PacingChartPoint | undefined,
                                })),
                                isTooltipActive: active,
                                },
                                data.chartData
                            );

                            if (
                                !active ||
                                !isInspectablePoint(
                                    point,
                                    data.isCurrentMonth,
                                    data.currentLastDay
                                )
                            ) {
                                return null;
                            }

                            return (
                                <ChartTooltipContent
                                    active={active}
                                    payload={payload}
                                    label={label}
                                    indicator="dot"
                                    payloadSorter={(nextPayload) =>
                                        [...nextPayload].sort(
                                            (left, right) =>
                                                (TOOLTIP_ORDER[
                                                    String(left.dataKey ?? left.name ?? "")
                                                ] ?? 99) -
                                                (TOOLTIP_ORDER[
                                                    String(right.dataKey ?? right.name ?? "")
                                                ] ?? 99)
                                        )
                                    }
                                    labelFormatter={(nextLabel) =>
                                        `${monthLabel} ${nextLabel ?? ""}`
                                    }
                                    formatter={(value: ValueType) =>
                                        formatDetailedCurrency(Number(value))
                                    }
                                />
                            );
                        }}
                    />
                </AreaChart>
            </ChartContainer>
        </DashboardSurface>
    );
}
