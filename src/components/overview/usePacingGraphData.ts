"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { getMonthlyIncome } from "@/lib/services/incomeService";
import { getTransactions } from "@/lib/services/transactionService";
import { Transaction } from "@/lib/types/transaction";
import {
    buildPacingChartModel,
    PacingChartModel,
    PacingTransactionInput,
} from "./pacingGraphData";

interface UsePacingGraphDataResult {
    data: PacingChartModel | null;
    loading: boolean;
    error: Error | null;
}

function toPacingTransaction(transaction: Transaction): PacingTransactionInput {
    return {
        amountCents: transaction.amount,
        date: transaction.date.toDate(),
        excluded: transaction.excluded,
    };
}

export function usePacingGraphData(monthDate: Date): UsePacingGraphDataResult {
    const { user } = useAuth();
    const [data, setData] = useState<PacingChartModel | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);
    const monthKey = format(monthDate, "yyyy-MM");

    useEffect(() => {
        let isActive = true;

        async function fetchPacingData() {
            if (!user) {
                if (isActive) {
                    setData(null);
                    setError(null);
                    setLoading(false);
                }
                return;
            }

            setLoading(true);

            try {
                const normalizedMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
                const previousMonth = new Date(
                    normalizedMonth.getFullYear(),
                    normalizedMonth.getMonth() - 1,
                    1
                );
                const currentStartDate = normalizedMonth;
                const currentEndDate = new Date(
                    normalizedMonth.getFullYear(),
                    normalizedMonth.getMonth() + 1,
                    0,
                    23,
                    59,
                    59
                );
                const previousStartDate = previousMonth;
                const previousEndDate = new Date(
                    previousMonth.getFullYear(),
                    previousMonth.getMonth() + 1,
                    0,
                    23,
                    59,
                    59
                );

                const [income, currentTransactions, previousTransactions] = await Promise.all([
                    getMonthlyIncome(user.uid, monthKey),
                    getTransactions(
                        user.uid,
                        {
                            startDate: currentStartDate,
                            endDate: currentEndDate,
                            type: "expense",
                        },
                        null
                    ),
                    getTransactions(
                        user.uid,
                        {
                            startDate: previousStartDate,
                            endDate: previousEndDate,
                            type: "expense",
                        },
                        null
                    ),
                ]);

                if (!isActive) {
                    return;
                }

                setData(
                    buildPacingChartModel({
                        monthDate: normalizedMonth,
                        budgetLimitCents: income?.amount ?? 0,
                        currentTransactions: currentTransactions.map(toPacingTransaction),
                        previousTransactions: previousTransactions.map(toPacingTransaction),
                    })
                );
                setError(null);
            } catch (fetchError) {
                if (!isActive) {
                    return;
                }

                setError(fetchError as Error);
                setData(null);
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        }

        void fetchPacingData();

        return () => {
            isActive = false;
        };
    }, [monthDate, monthKey, user]);

    return { data, loading, error };
}
