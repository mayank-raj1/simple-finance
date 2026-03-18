import type { IncomingMessageSummary } from "@/lib/types/incomingMessage";

interface BootstrapIncomingReviewStatusParams {
  loadSummary: () => Promise<IncomingMessageSummary>;
  processQueue: () => Promise<IncomingMessageSummary>;
  applySummary: (summary: IncomingMessageSummary) => void;
  isCancelled?: () => boolean;
  onProcessError?: (error: unknown) => void;
  onSummaryError?: (error: unknown) => void;
}

function shouldSkipUpdate(isCancelled: (() => boolean) | undefined): boolean {
  return isCancelled?.() ?? false;
}

export async function bootstrapIncomingReviewStatus({
  loadSummary,
  processQueue,
  applySummary,
  isCancelled,
  onProcessError,
  onSummaryError,
}: BootstrapIncomingReviewStatusParams): Promise<void> {
  let hasAppliedSummary = false;

  try {
    const summary = await loadSummary();
    if (shouldSkipUpdate(isCancelled)) {
      return;
    }

    applySummary(summary);
    hasAppliedSummary = true;
  } catch (error) {
    onSummaryError?.(error);
  }

  try {
    const processedSummary = await processQueue();
    if (shouldSkipUpdate(isCancelled)) {
      return;
    }

    applySummary(processedSummary);
  } catch (error) {
    onProcessError?.(error);

    if (hasAppliedSummary) {
      return;
    }

    try {
      const fallbackSummary = await loadSummary();
      if (shouldSkipUpdate(isCancelled)) {
        return;
      }

      applySummary(fallbackSummary);
    } catch (summaryError) {
      onSummaryError?.(summaryError);
    }
  }
}
