"use client";

import { useState } from "react";
import { useRecurringTransactions } from "@/lib/hooks/useRecurringTransactions";
import { useAnimatedValue } from "@/lib/hooks/useAnimatedValue";
import { RecurringTransaction } from "@/lib/types/recurring";
import { centsToDollars } from "@/lib/utils/money";
import { Timestamp } from "@/lib/firebase/firestore";
import {
    DashboardSectionHeader,
    DashboardSurface,
} from "@/components/design-system";

interface CalendarDay {
    day: number;
    bills: Array<{
        name: string;
        amount: number; // dollars
    }>;
}

interface RecurringCalendarProps {
    monthDate: Date;
}

export function RecurringCalendar({ monthDate }: RecurringCalendarProps) {
    const { recurring, loading } = useRecurringTransactions({ activeOnly: true });
    const [hoveredDay, setHoveredDay] = useState<number | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    const year = monthDate.getFullYear();
    const month = monthDate.getMonth(); // 0-indexed
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const monthName = monthDate.toLocaleString("en-US", { month: "short" });
    const yearStr = String(year);

    // Get the first day of the month (0=Sun, 1=Mon, etc.)
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    // Shift so Monday=0
    const startOffset = (firstDayOfWeek + 6) % 7;

    // Map recurring transactions to calendar days
    const calendarDays: CalendarDay[] = (() => {
        const days: CalendarDay[] = Array.from({ length: daysInMonth }, (_, i) => ({
            day: i + 1,
            bills: [],
        }));

        recurring.forEach((rt: RecurringTransaction) => {
            if (rt.type !== "expense") return;

            // Determine which day this bill falls on
            let billDay: number | null = null;

            if (rt.dayOfMonth) {
                billDay = Math.min(rt.dayOfMonth, daysInMonth);
            } else if (rt.nextOccurrenceDate) {
                const nextDate =
                    rt.nextOccurrenceDate instanceof Timestamp
                        ? rt.nextOccurrenceDate.toDate()
                        : new Date(rt.nextOccurrenceDate);
                if (
                    nextDate.getFullYear() === year &&
                    nextDate.getMonth() === month
                ) {
                    billDay = nextDate.getDate();
                }
            }

            if (billDay && billDay >= 1 && billDay <= daysInMonth) {
                days[billDay - 1].bills.push({
                    name: rt.name,
                    amount: centsToDollars(rt.amount),
                });
            }
        });

        return days;
    })();

    // Total expected this month
    const totalExpected = calendarDays.reduce(
        (sum, d) => sum + d.bills.reduce((s, b) => s + b.amount, 0),
        0
    );
    const animatedTotalExpected = useAnimatedValue(totalExpected, {
        duration: 1000,
        precision: 2,
    });

    const upcomingBills = calendarDays
        .filter((day) => day.bills.length > 0)
        .flatMap((day) =>
            day.bills.map((bill) => ({
                ...bill,
                day: day.day,
            }))
        )
        .sort((a, b) => a.day - b.day);

    // Hovered day data
    const hoveredDayData = hoveredDay ? calendarDays[hoveredDay - 1] : null;

    const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];

    if (loading) {
        return (
            <DashboardSurface className="min-h-[400px] items-center justify-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#bef264]" />
            </DashboardSurface>
        );
    }

    return (
        <DashboardSurface className="animate-in fade-in-0 slide-in-from-bottom-2 relative min-h-[400px] duration-200">
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
                <DashboardSectionHeader eyebrow="Upcoming Bills" />
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
                    {monthName.toUpperCase()} {yearStr}
                </span>
            </div>

            <div className="space-y-3 sm:hidden">
                {upcomingBills.length === 0 ? (
                    <div className="flex h-32 items-center justify-center text-sm dashboard-text-muted">
                        No bills for this month
                    </div>
                ) : (
                    upcomingBills.slice(0, 6).map((bill, index) => (
                        <DashboardSurface
                            key={`${bill.day}-${bill.name}-${index}`}
                            className="dashboard-row-reveal flex-row items-center justify-between rounded-2xl"
                            padding="sm"
                            variant="soft"
                            style={{
                                animationDelay: `${index * 35}ms`,
                            }}
                        >
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-white">{bill.name}</p>
                                <p className="mt-1 text-xs uppercase tracking-[0.16em] dashboard-text-muted">
                                    Day {bill.day}
                                </p>
                            </div>
                            <p className="dashboard-money pl-3 text-sm font-semibold text-white">
                                ${bill.amount.toFixed(2)}
                            </p>
                        </DashboardSurface>
                    ))
                )}
            </div>

            {/* Day labels */}
            <div className="mb-1 hidden grid-cols-7 gap-1 sm:grid">
                {dayLabels.map((label, i) => (
                    <div
                        key={i}
                        className="py-1 text-center text-[10px] uppercase dashboard-text-muted"
                    >
                        {label}
                    </div>
                ))}
            </div>

            {/* Calendar grid */}
            <div className="hidden flex-1 grid-cols-7 gap-1 sm:grid">
                {/* Empty cells for offset */}
                {Array.from({ length: startOffset }).map((_, i) => (
                    <div key={`empty-${i}`} />
                ))}

                {calendarDays.map((calDay) => {
                    const hasBills = calDay.bills.length > 0;
                    const today = new Date();
                    const isToday =
                        calDay.day === today.getDate() &&
                        month === today.getMonth() &&
                        year === today.getFullYear();

                    return (
                        <div
                            key={calDay.day}
                            className={`
                relative flex items-center justify-center rounded-lg text-sm py-2 cursor-default
                transition-all duration-200 ease-out
                ${hasBills
                                    ? "border border-[color:var(--dashboard-accent)]/30 bg-[color:var(--dashboard-accent)]/[0.08] text-white font-semibold"
                                    : "border border-white/[0.04] text-[#9ca3af]/60"
                                }
                ${isToday ? "ring-1 ring-[color:var(--dashboard-accent)]/50" : ""}
              `}
                            onMouseEnter={(e) => {
                                if (hasBills) {
                                    setHoveredDay(calDay.day);
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const container = e.currentTarget.closest(".dashboard-surface")?.getBoundingClientRect();
                                    if (container) {
                                        setMousePos({
                                            x: rect.left + rect.width / 2 - container.left,
                                            y: rect.top - container.top,
                                        });
                                    }
                                }
                            }}
                            onMouseLeave={() => setHoveredDay(null)}
                        >
                            {calDay.day}
                            {hasBills && (
                                <div className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[color:var(--dashboard-accent)]" />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Total expected */}
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
                <span className="text-[10px] uppercase tracking-[0.15em] text-[#9ca3af]">
                    Total Expected
                </span>
                <span className="dashboard-metric-value text-2xl text-white">
                    ${animatedTotalExpected.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                    })}
                </span>
            </div>

            {/* Hover tooltip */}
            {hoveredDay && hoveredDayData && hoveredDayData.bills.length > 0 && (
                <div
                    className="dashboard-tooltip absolute z-50 hidden min-w-[140px] px-4 py-3 text-sm pointer-events-none sm:block"
                    style={{
                        left: Math.max(16, Math.min(mousePos.x - 70, 200)),
                        top: mousePos.y - 8,
                        transform: "translateY(-100%)",
                    }}
                >
                    {hoveredDayData.bills.map((bill, i) => (
                        <div key={i} className="flex items-center justify-between gap-4 mb-1 last:mb-0">
                            <span className="text-xs truncate dashboard-text-muted">{bill.name}</span>
                            <span className="text-white font-semibold text-xs tabular-nums">
                                ${bill.amount.toFixed(2)}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </DashboardSurface>
    );
}
