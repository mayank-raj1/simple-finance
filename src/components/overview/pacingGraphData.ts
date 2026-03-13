export interface PacingTransactionInput {
    amountCents: number;
    date: Date;
    excluded?: boolean;
}

export interface DailySpendPoint {
    day: number;
    dailySpendCents: number;
    cumulativeSpendCents: number;
}

export interface PacingChartPoint {
    day: number;
    dayLabel: string;
    currentDailySpendCents: number | null;
    currentCumulativeCents: number | null;
    previousDailySpendCents: number | null;
    previousCumulativeCents: number | null;
}

export interface PacingSummaryState {
    totalSpentCents: number;
    budgetLimitCents: number;
    helperLabel: string | null;
    helperValueCents: number | null;
    helperTone: "positive" | "negative" | "neutral";
    isOverBudget: boolean;
}

export interface PacingChartModel {
    chartData: PacingChartPoint[];
    currentSeries: DailySpendPoint[];
    previousSeries: DailySpendPoint[];
    summary: PacingSummaryState;
    currentLastDay: number | null;
    previousLastDay: number | null;
    maxVisibleDay: number;
    yAxisMaxCents: number;
    hasPreviousMonthData: boolean;
    isCurrentMonth: boolean;
}

interface BuildDailySpendSeriesInput {
    monthDate: Date;
    transactions: PacingTransactionInput[];
    truncateToToday?: boolean;
    today?: Date;
}

interface BuildPacingChartModelInput {
    monthDate: Date;
    budgetLimitCents: number;
    currentTransactions: PacingTransactionInput[];
    previousTransactions: PacingTransactionInput[];
    today?: Date;
}

function startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isSameMonth(date: Date, monthDate: Date): boolean {
    return (
        date.getFullYear() === monthDate.getFullYear() &&
        date.getMonth() === monthDate.getMonth()
    );
}

function getDaysInMonth(monthDate: Date): number {
    return new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
}

function buildSummaryState(
    totalSpentCents: number,
    budgetLimitCents: number,
    isCurrentMonth: boolean
): PacingSummaryState {
    const helperDeltaCents = Math.abs(budgetLimitCents - totalSpentCents);
    const isOverBudget = totalSpentCents > budgetLimitCents;

    if (budgetLimitCents <= 0 && totalSpentCents <= 0) {
        return {
            totalSpentCents,
            budgetLimitCents,
            helperLabel: null,
            helperValueCents: null,
            helperTone: "neutral",
            isOverBudget: false,
        };
    }

    if (isCurrentMonth) {
        return {
            totalSpentCents,
            budgetLimitCents,
            helperLabel: isOverBudget ? "over budget" : "safe to spend",
            helperValueCents: helperDeltaCents,
            helperTone: isOverBudget ? "negative" : "positive",
            isOverBudget,
        };
    }

    return {
        totalSpentCents,
        budgetLimitCents,
        helperLabel: isOverBudget ? "over budget by" : "finished under budget by",
        helperValueCents: helperDeltaCents,
        helperTone: isOverBudget ? "negative" : "positive",
        isOverBudget,
    };
}

export function buildDailySpendSeries({
    monthDate,
    transactions,
    truncateToToday = false,
    today = new Date(),
}: BuildDailySpendSeriesInput): DailySpendPoint[] {
    const normalizedMonth = startOfMonth(monthDate);
    const daysInMonth = getDaysInMonth(normalizedMonth);
    const lastVisibleDay =
        truncateToToday && isSameMonth(today, normalizedMonth)
            ? Math.min(today.getDate(), daysInMonth)
            : daysInMonth;

    const dailyBuckets = new Array<number>(daysInMonth).fill(0);

    transactions.forEach((transaction) => {
        if (transaction.excluded || !isSameMonth(transaction.date, normalizedMonth)) {
            return;
        }

        const dayIndex = transaction.date.getDate() - 1;
        if (dayIndex >= 0 && dayIndex < daysInMonth) {
            dailyBuckets[dayIndex] += Math.max(0, Math.round(transaction.amountCents));
        }
    });

    const points: DailySpendPoint[] = [];
    let cumulativeSpendCents = 0;

    for (let dayIndex = 0; dayIndex < lastVisibleDay; dayIndex += 1) {
        cumulativeSpendCents += dailyBuckets[dayIndex];
        points.push({
            day: dayIndex + 1,
            dailySpendCents: dailyBuckets[dayIndex],
            cumulativeSpendCents,
        });
    }

    return points;
}

export function buildPacingChartModel({
    monthDate,
    budgetLimitCents,
    currentTransactions,
    previousTransactions,
    today = new Date(),
}: BuildPacingChartModelInput): PacingChartModel {
    const normalizedMonth = startOfMonth(monthDate);
    const previousMonth = new Date(
        normalizedMonth.getFullYear(),
        normalizedMonth.getMonth() - 1,
        1
    );
    const isCurrentMonth = isSameMonth(today, normalizedMonth);

    const currentSeries = buildDailySpendSeries({
        monthDate: normalizedMonth,
        transactions: currentTransactions,
        truncateToToday: isCurrentMonth,
        today,
    });
    const previousSeries = buildDailySpendSeries({
        monthDate: previousMonth,
        transactions: previousTransactions,
        truncateToToday: false,
        today,
    });

    const hasPreviousMonthData = previousSeries.some(
        (point) => point.dailySpendCents > 0 || point.cumulativeSpendCents > 0
    );
    const maxVisibleDay = Math.max(
        getDaysInMonth(normalizedMonth),
        getDaysInMonth(previousMonth)
    );

    const currentByDay = new Map(currentSeries.map((point) => [point.day, point]));
    const previousByDay = new Map(previousSeries.map((point) => [point.day, point]));

    const chartData: PacingChartPoint[] = Array.from(
        { length: maxVisibleDay },
        (_, index) => {
            const day = index + 1;
            const currentPoint = currentByDay.get(day);
            const previousPoint = previousByDay.get(day);

            return {
                day,
                dayLabel: String(day).padStart(2, "0"),
                currentDailySpendCents: currentPoint?.dailySpendCents ?? null,
                currentCumulativeCents: currentPoint?.cumulativeSpendCents ?? null,
                previousDailySpendCents: hasPreviousMonthData
                    ? previousPoint?.dailySpendCents ?? null
                    : null,
                previousCumulativeCents: hasPreviousMonthData
                    ? previousPoint?.cumulativeSpendCents ?? null
                    : null,
            };
        }
    );

    const currentLastDay =
        currentSeries.length > 0 ? currentSeries[currentSeries.length - 1].day : null;
    const previousLastDay =
        previousSeries.length > 0 ? previousSeries[previousSeries.length - 1].day : null;
    const totalSpentCents =
        currentSeries.length > 0
            ? currentSeries[currentSeries.length - 1].cumulativeSpendCents
            : 0;
    const previousTotalCents =
        previousSeries.length > 0
            ? previousSeries[previousSeries.length - 1].cumulativeSpendCents
            : 0;
    const yAxisMaxBase = Math.max(budgetLimitCents, totalSpentCents, previousTotalCents);
    const yAxisMaxCents = yAxisMaxBase > 0 ? Math.ceil(yAxisMaxBase * 1.05) : 100;

    return {
        chartData,
        currentSeries,
        previousSeries,
        summary: buildSummaryState(totalSpentCents, budgetLimitCents, isCurrentMonth),
        currentLastDay,
        previousLastDay,
        maxVisibleDay,
        yAxisMaxCents,
        hasPreviousMonthData,
        isCurrentMonth,
    };
}
