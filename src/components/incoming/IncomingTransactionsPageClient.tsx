"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useIncomingReviewStatus } from "@/contexts/IncomingReviewStatusContext";
import { useCategories } from "@/lib/hooks/useCategories";
import { useIncomingMessages } from "@/lib/hooks/useIncomingMessages";
import { applyMerchantOverrideToMatchingTransactions } from "@/lib/utils/importTransparency";
import {
  hasBlockingParsedTransactionIssues,
  mergeParsedTransactionReviewIssues,
} from "@/lib/utils/parsedTransactionReview";
import { DashboardEmptyState } from "@/components/design-system";
import { IncomingReviewPageHeader } from "./IncomingReviewPageHeader";
import { IncomingReviewWorkspace } from "./IncomingReviewWorkspace";

export function IncomingTransactionsPageClient() {
  const router = useRouter();
  const [hasInitialized, setHasInitialized] = useState(false);
  const lastSharedReviewReloadCountRef = useRef(0);
  const { categories } = useCategories();
  const { summary: sharedSummary, syncSummary } = useIncomingReviewStatus();
  const {
    items,
    loading,
    error,
    loadReview,
    processQueue,
    updateItem,
    discardItems,
    commitSelected,
    setItems,
  } = useIncomingMessages();

  const loadReviewAndSync = useCallback(async () => {
    const result = await loadReview();
    syncSummary(result.summary);
    return result;
  }, [loadReview, syncSummary]);

  const processQueueAndSync = useCallback(async () => {
    const result = await processQueue();
    syncSummary(result.summary);
    return result;
  }, [processQueue, syncSummary]);

  const loadInitialReview = useCallback(async () => {
    const result = await loadReviewAndSync();
    if (result.items.length === 0 && result.summary.queued > 0) {
      return processQueueAndSync();
    }

    return result;
  }, [loadReviewAndSync, processQueueAndSync]);

  useEffect(() => {
    let active = true;

    void loadInitialReview()
      .catch(async () => {
        await processQueueAndSync().catch(() => {});
      })
      .finally(() => {
        if (active) {
          setHasInitialized(true);
        }
      });

    return () => {
      active = false;
    };
  }, [loadInitialReview, processQueueAndSync]);

  useEffect(() => {
    if (!hasInitialized || loading || sharedSummary.awaitingReview <= items.length) {
      return;
    }

    if (lastSharedReviewReloadCountRef.current === sharedSummary.awaitingReview) {
      return;
    }

    lastSharedReviewReloadCountRef.current = sharedSummary.awaitingReview;
    void loadReviewAndSync().catch(() => {});
  }, [hasInitialized, items.length, loadReviewAndSync, loading, sharedSummary.awaitingReview]);

  useEffect(() => {
    if (!error) {
      return;
    }

    toast.error(error);
  }, [error]);

  const handleImport = async () => {
    try {
      const selectedBeforeImport = items.filter((item) => item.selected).length;
      const result = await commitSelected();
      syncSummary(result.summary);
      toast.success(`Imported ${result.imported} queued transaction${result.imported !== 1 ? "s" : ""}.`);
      if (selectedBeforeImport > 0 && selectedBeforeImport === items.length) {
        router.push("/transactions");
      }
    } catch (commitError) {
      toast.error(commitError instanceof Error ? commitError.message : "Failed to import queued messages.");
    }
  };

  const handleDiscard = async (incomingMessageId: string) => {
    try {
      const result = await discardItems([incomingMessageId]);
      if ("summary" in result) {
        syncSummary(result.summary);
      }
      toast.success("Discarded queued message.");
    } catch (discardError) {
      toast.error(
        discardError instanceof Error ? discardError.message : "Failed to discard queued message."
      );
    }
  };

  const handleCheckAgain = async () => {
    try {
      const result = await processQueueAndSync();
      const messages = [
        result.autoImportedCount > 0
          ? `Imported ${result.autoImportedCount} ready transaction${
              result.autoImportedCount !== 1 ? "s" : ""
            }.`
          : null,
        result.summary.awaitingReview > 0
          ? `${result.summary.awaitingReview} transaction${
              result.summary.awaitingReview !== 1 ? "s" : ""
            } still need review.`
          : null,
      ].filter((message): message is string => Boolean(message));

      if (messages.length > 0) {
        toast.success(messages.join(" "));
      }
    } catch (processError) {
      toast.error(processError instanceof Error ? processError.message : "Failed to process queued messages.");
    }
  };

  const handleApplyMerchantToAll = (incomingMessageId: string) => {
    setItems((currentItems) => {
      const updatedTransactions = applyMerchantOverrideToMatchingTransactions(
        currentItems,
        incomingMessageId
      );
      const updatedById = new Map(updatedTransactions.map((transaction) => [transaction.id, transaction]));

      return currentItems.map((item) => {
        const nextTransaction = updatedById.get(item.id);
        if (!nextTransaction) {
          return item;
        }

        const nextIssues = mergeParsedTransactionReviewIssues(item.reviewIssues, nextTransaction);

        return {
          ...item,
          ...nextTransaction,
          reviewIssues: nextIssues,
          selected: hasBlockingParsedTransactionIssues(nextIssues) ? false : item.selected,
        };
      });
    });
  };

  const showingInitialSkeleton = !hasInitialized && items.length === 0;
  const checking = loading || showingInitialSkeleton || (items.length === 0 && sharedSummary.processing > 0);

  return (
    <div className="space-y-6" data-tour="incoming-page">
      <IncomingReviewPageHeader checking={checking} onCheckAgain={() => void handleCheckAgain()} />

      {items.length === 0 && !checking ? (
        <DashboardEmptyState
          description="Process the queue to pull in new messages. If auto import is enabled, ready transactions may already be imported."
          icon={Inbox}
          title="No queued messages to review"
        >
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="dashboard-pill"
              onClick={() => void handleCheckAgain()}
            >
              Check again
            </Button>
          </div>
        </DashboardEmptyState>
      ) : (
        <IncomingReviewWorkspace
          categories={categories}
          items={items}
          loading={checking}
          onApplyMerchantToAll={handleApplyMerchantToAll}
          onDiscard={(incomingMessageId) => {
            void handleDiscard(incomingMessageId);
          }}
          onImport={() => void handleImport()}
          onUpdate={updateItem}
        />
      )}
    </div>
  );
}
