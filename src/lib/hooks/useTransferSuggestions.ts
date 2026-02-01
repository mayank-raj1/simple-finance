"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { TransferPair } from "../types/transfer";
import { detectTransfers, linkTransfer } from "../services/transferService";
import { getTransactions } from "../services/transactionService";

interface UseTransferSuggestionsReturn {
  suggestions: TransferPair[];
  loading: boolean;
  error: Error | null;
  dismissedPairs: Set<string>;
  linkPair: (transaction1Id: string, transaction2Id: string) => Promise<void>;
  dismissPair: (pairId: string) => void;
  refresh: () => Promise<void>;
}

export function useTransferSuggestions(): UseTransferSuggestionsReturn {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<TransferPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [dismissedPairs, setDismissedPairs] = useState<Set<string>>(new Set());

  const fetchSuggestions = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      // Get recent transactions (last 90 days)
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 90);

      const transactions = await getTransactions(
        user.uid,
        { startDate, endDate },
        1000 // Get up to 1000 transactions
      );

      // Detect potential transfers
      const detectedPairs = detectTransfers(transactions);

      // Filter out dismissed pairs
      const filteredPairs = detectedPairs.filter(
        (pair) => !dismissedPairs.has(pair.id)
      );

      setSuggestions(filteredPairs);
    } catch (err) {
      console.error("Error fetching transfer suggestions:", err);
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user, dismissedPairs]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const linkPair = async (transaction1Id: string, transaction2Id: string) => {
    if (!user) return;

    try {
      await linkTransfer(user.uid, transaction1Id, transaction2Id);

      // Remove the linked pair from suggestions
      setSuggestions((prev) =>
        prev.filter(
          (pair) =>
            pair.transaction1Id !== transaction1Id &&
            pair.transaction2Id !== transaction2Id
        )
      );

      // Refresh suggestions to update with latest data
      await fetchSuggestions();
    } catch (err) {
      console.error("Error linking transfer:", err);
      throw err;
    }
  };

  const dismissPair = (pairId: string) => {
    setDismissedPairs((prev) => new Set(prev).add(pairId));
    setSuggestions((prev) => prev.filter((pair) => pair.id !== pairId));
  };

  return {
    suggestions,
    loading,
    error,
    dismissedPairs,
    linkPair,
    dismissPair,
    refresh: fetchSuggestions,
  };
}
