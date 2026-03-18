"use client";

import { useCallback, useState } from "react";
import {
  commitIncomingMessageReviewRequest,
  discardIncomingMessagesRequest,
  getIncomingMessageReviewRequest,
  processIncomingMessagesRequest,
} from "@/lib/services/incomingMessageClientService";
import {
  IncomingMessageCommitTransactionInput,
  IncomingMessageReviewItem,
  IncomingMessageSummary,
} from "@/lib/types/incomingMessage";
import {
  hasBlockingParsedTransactionIssues,
  mergeParsedTransactionReviewIssues,
} from "@/lib/utils/parsedTransactionReview";
import {
  decrementAwaitingReviewSummary,
  EMPTY_INCOMING_MESSAGE_SUMMARY,
} from "@/lib/utils/incomingMessageSummary";

export function useIncomingMessages() {
  const [items, setItems] = useState<IncomingMessageReviewItem[]>([]);
  const [summary, setSummary] = useState<IncomingMessageSummary>(EMPTY_INCOMING_MESSAGE_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReview = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getIncomingMessageReviewRequest();
      setItems(result.items);
      setSummary(result.summary);
      setError(null);
      return result;
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Failed to load queued messages.";
      setError(message);
      throw loadError;
    } finally {
      setLoading(false);
    }
  }, []);

  const processQueue = useCallback(async () => {
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const processResult = await processIncomingMessagesRequest(timezone);
      const reviewResult = await getIncomingMessageReviewRequest();
      setItems(reviewResult.items);
      setSummary(reviewResult.summary);
      setError(null);
      return {
        ...processResult,
        items: reviewResult.items,
        summary: reviewResult.summary,
      };
    } catch (processError) {
      const message =
        processError instanceof Error ? processError.message : "Failed to process queued messages.";
      setError(message);
      throw processError;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateItem = useCallback(
    (incomingMessageId: string, updates: Partial<IncomingMessageReviewItem>) => {
      setItems((currentItems) =>
        currentItems.map((item) => {
          if (item.incomingMessageId !== incomingMessageId) {
            return item;
          }

          const nextDate = updates.date ?? item.date;
          const nextName = updates.name ?? updates.cleanedMerchant ?? item.name;
          const nextCleanedMerchant =
            updates.cleanedMerchant ?? updates.name ?? item.cleanedMerchant ?? item.name;
          const nextItem: IncomingMessageReviewItem = {
            ...item,
            ...updates,
            date: nextDate,
            name: nextName,
            cleanedMerchant: nextCleanedMerchant,
          };

          const nextIssues = mergeParsedTransactionReviewIssues(item.reviewIssues, nextItem);

          return {
            ...nextItem,
            selected: hasBlockingParsedTransactionIssues(nextIssues)
              ? false
              : (updates.selected ?? nextItem.selected),
            reviewIssues: nextIssues,
          };
        })
      );
    },
    []
  );

  const discardItems = useCallback(async (incomingMessageIds: string[]) => {
    if (incomingMessageIds.length === 0) {
      return { discarded: 0 };
    }

    setLoading(true);
    try {
      const result = await discardIncomingMessagesRequest(incomingMessageIds);
      let nextSummary = EMPTY_INCOMING_MESSAGE_SUMMARY;
      setItems((currentItems) =>
        currentItems.filter((item) => !incomingMessageIds.includes(item.incomingMessageId))
      );
      setSummary((currentSummary) => {
        nextSummary = decrementAwaitingReviewSummary(currentSummary, incomingMessageIds.length);
        return nextSummary;
      });
      setError(null);
      return {
        ...result,
        summary: nextSummary,
      };
    } catch (discardError) {
      const message =
        discardError instanceof Error ? discardError.message : "Failed to discard queued messages.";
      setError(message);
      throw discardError;
    } finally {
      setLoading(false);
    }
  }, []);

  const commitSelected = useCallback(async () => {
    const selectedItems = items.filter((item) => item.selected);
    const payload: IncomingMessageCommitTransactionInput[] = selectedItems.map((item) => ({
      incomingMessageId: item.incomingMessageId,
      transaction: {
        id: item.id,
        name: item.name,
        rawDescription: item.rawDescription,
        cleanedMerchant: item.cleanedMerchant,
        amount: item.amount,
        type: item.type,
        categoryId: item.categoryId,
        tagIds: item.tagIds || [],
        notes: item.notes,
        selected: true,
        dateIso: item.date.toISOString(),
        categorizationConfidence: item.categorizationConfidence,
        categorizationTier: item.categorizationTier,
        categorizationSource: item.categorizationSource,
        merchantDecision: item.merchantDecision,
        categoryDecision: item.categoryDecision,
      },
    }));

    setLoading(true);
    try {
      const result = await commitIncomingMessageReviewRequest(payload);
      let nextSummary = EMPTY_INCOMING_MESSAGE_SUMMARY;
      setItems((currentItems) => currentItems.filter((item) => !item.selected));
      setSummary((currentSummary) => {
        nextSummary = decrementAwaitingReviewSummary(currentSummary, payload.length);
        return nextSummary;
      });
      setError(null);
      return {
        ...result,
        summary: nextSummary,
      };
    } catch (commitError) {
      const message =
        commitError instanceof Error ? commitError.message : "Failed to import queued messages.";
      setError(message);
      throw commitError;
    } finally {
      setLoading(false);
    }
  }, [items]);

  return {
    items,
    summary,
    loading,
    error,
    loadReview,
    processQueue,
    updateItem,
    discardItems,
    commitSelected,
    setItems,
  };
}
