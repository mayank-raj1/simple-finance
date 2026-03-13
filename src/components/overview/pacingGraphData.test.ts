import { describe, expect, it } from "vitest";
import {
    buildDailySpendSeries,
    buildPacingChartModel,
    PacingTransactionInput,
} from "./pacingGraphData";

function createTransaction(
    date: string,
    amountCents: number,
    excluded = false
): PacingTransactionInput {
    return {
        amountCents,
        date: new Date(`${date}T12:00:00.000Z`),
        excluded,
    };
}

describe("buildDailySpendSeries", () => {
    it("truncates the current month at today", () => {
        const series = buildDailySpendSeries({
            monthDate: new Date("2026-03-01T12:00:00.000Z"),
            transactions: [
                createTransaction("2026-03-05", 1500),
                createTransaction("2026-03-20", 2500),
            ],
            truncateToToday: true,
            today: new Date("2026-03-13T12:00:00.000Z"),
        });

        expect(series).toHaveLength(13);
        expect(series[12]).toMatchObject({
            day: 13,
            cumulativeSpendCents: 1500,
        });
    });

    it.each([
        ["2026-01-01T12:00:00.000Z", 31],
        ["2026-04-01T12:00:00.000Z", 30],
        ["2024-02-01T12:00:00.000Z", 29],
        ["2026-02-01T12:00:00.000Z", 28],
    ])("returns the full month for %s", (monthDate, expectedDays) => {
        const series = buildDailySpendSeries({
            monthDate: new Date(monthDate),
            transactions: [],
            today: new Date("2026-03-13T12:00:00.000Z"),
        });

        expect(series).toHaveLength(expectedDays);
        expect(series.at(-1)?.day).toBe(expectedDays);
    });
});

describe("buildPacingChartModel", () => {
    it("extends the x-domain to the longer of the selected and prior months", () => {
        const model = buildPacingChartModel({
            monthDate: new Date("2026-02-01T12:00:00.000Z"),
            budgetLimitCents: 200000,
            currentTransactions: [createTransaction("2026-02-03", 1000)],
            previousTransactions: [createTransaction("2026-01-31", 2000)],
            today: new Date("2026-03-13T12:00:00.000Z"),
        });

        expect(model.maxVisibleDay).toBe(31);
        expect(model.previousSeries).toHaveLength(31);
        expect(model.chartData.at(-1)?.day).toBe(31);
        expect(model.chartData.at(-1)?.previousCumulativeCents).toBe(2000);
    });

    it("keeps the current cumulative series intact across the budget line", () => {
        const model = buildPacingChartModel({
            monthDate: new Date("2026-03-01T12:00:00.000Z"),
            budgetLimitCents: 10000,
            currentTransactions: [
                createTransaction("2026-03-02", 5000),
                createTransaction("2026-03-03", 6000),
            ],
            previousTransactions: [],
            today: new Date("2026-03-31T12:00:00.000Z"),
        });

        const dayTwo = model.chartData.find((point) => point.day === 2);
        const dayThree = model.chartData.find((point) => point.day === 3);

        expect(dayTwo).toMatchObject({
            currentDailySpendCents: 5000,
            currentCumulativeCents: 5000,
        });
        expect(dayThree).toMatchObject({
            currentDailySpendCents: 6000,
            currentCumulativeCents: 11000,
        });
        expect(model.summary.isOverBudget).toBe(true);
    });

    it("hides the previous-month series when there is no prior data", () => {
        const model = buildPacingChartModel({
            monthDate: new Date("2026-03-01T12:00:00.000Z"),
            budgetLimitCents: 50000,
            currentTransactions: [createTransaction("2026-03-02", 2500)],
            previousTransactions: [],
            today: new Date("2026-03-31T12:00:00.000Z"),
        });

        expect(model.hasPreviousMonthData).toBe(false);
        expect(model.chartData.every((point) => point.previousCumulativeCents === null)).toBe(
            true
        );
    });

    it("computes past-month summary copy as a final result", () => {
        const model = buildPacingChartModel({
            monthDate: new Date("2026-01-01T12:00:00.000Z"),
            budgetLimitCents: 50000,
            currentTransactions: [createTransaction("2026-01-04", 12000)],
            previousTransactions: [],
            today: new Date("2026-03-13T12:00:00.000Z"),
        });

        expect(model.summary).toMatchObject({
            helperLabel: "finished under budget by",
            helperValueCents: 38000,
            helperTone: "positive",
            isOverBudget: false,
        });
    });

    it("ignores excluded transactions", () => {
        const model = buildPacingChartModel({
            monthDate: new Date("2026-03-01T12:00:00.000Z"),
            budgetLimitCents: 10000,
            currentTransactions: [
                createTransaction("2026-03-02", 5000),
                createTransaction("2026-03-03", 7000, true),
            ],
            previousTransactions: [],
            today: new Date("2026-03-31T12:00:00.000Z"),
        });

        expect(model.summary.totalSpentCents).toBe(5000);
    });
});
