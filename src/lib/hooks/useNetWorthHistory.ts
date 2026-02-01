"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { NetWorthPoint } from "../types/netWorth";
import { getNetWorthHistory, generateHistoricalNetWorth, getNetWorthSummary } from "../services/netWorthService";
import { getTransactions } from "../services/transactionService";
import { getAccounts } from "../services/accountService";

export type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

interface UseNetWorthHistoryReturn {
  history: NetWorthPoint[];
  loading: boolean;
  error: Error | null;
  timeRange: TimeRange;
  setTimeRange: (range: TimeRange) => void;
  summary: {
    current: number;
    start: number;
    change: number;
    changePercent: number;
  } | null;
}

export function useNetWorthHistory(): UseNetWorthHistoryReturn {
  const { user } = useAuth();
  const [history, setHistory] = useState<NetWorthPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>("6M");
  const [summary, setSummary] = useState<{
    current: number;
    start: number;
    change: number;
    changePercent: number;
  } | null>(null);

  useEffect(() => {
    if (!user) return;

    const fetchHistory = async () => {
      setLoading(true);
      setError(null);

      try {
        const endDate = new Date();
        let startDate = new Date();

        // Calculate start date based on time range
        switch (timeRange) {
          case "1M":
            startDate.setMonth(startDate.getMonth() - 1);
            break;
          case "3M":
            startDate.setMonth(startDate.getMonth() - 3);
            break;
          case "6M":
            startDate.setMonth(startDate.getMonth() - 6);
            break;
          case "1Y":
            startDate.setFullYear(startDate.getFullYear() - 1);
            break;
          case "ALL":
            startDate = new Date(2000, 0, 1); // Far back date
            break;
        }

        // Try to get stored history first
        let historyData = await getNetWorthHistory(user.uid, startDate, endDate);

        // If no stored history, generate from transactions
        if (historyData.length === 0) {
          const [transactions, accounts] = await Promise.all([
            getTransactions(user.uid, { startDate, endDate }, 10000), // Get all transactions
            getAccounts(user.uid),
          ]);

          historyData = await generateHistoricalNetWorth(
            user.uid,
            transactions,
            accounts
          );
        }

        setHistory(historyData);

        // Calculate summary
        if (historyData.length > 0) {
          const summaryData = await getNetWorthSummary(user.uid, startDate, endDate);
          setSummary(summaryData);
        } else {
          setSummary(null);
        }
      } catch (err) {
        console.error("Error fetching net worth history:", err);
        setError(err as Error);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [user, timeRange]);

  return {
    history,
    loading,
    error,
    timeRange,
    setTimeRange,
    summary,
  };
}
