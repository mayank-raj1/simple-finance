import type { IncomingMessageSummary } from "@/lib/types/incomingMessage";

export const EMPTY_INCOMING_MESSAGE_SUMMARY: IncomingMessageSummary = {
  queued: 0,
  processing: 0,
  awaitingReview: 0,
};

export function hasPendingIncomingMessages(summary: IncomingMessageSummary): boolean {
  return summary.queued > 0 || summary.processing > 0 || summary.awaitingReview > 0;
}

export function hasReviewPendingIncomingMessages(summary: IncomingMessageSummary): boolean {
  return summary.awaitingReview > 0;
}

export function decrementAwaitingReviewSummary(
  summary: IncomingMessageSummary,
  resolvedCount: number
): IncomingMessageSummary {
  return {
    ...summary,
    awaitingReview: Math.max(0, summary.awaitingReview - resolvedCount),
  };
}
