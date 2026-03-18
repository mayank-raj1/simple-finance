import { describe, expect, it } from "vitest";
import type { IncomingMessageSummary } from "@/lib/types/incomingMessage";
import {
  decrementAwaitingReviewSummary,
  hasPendingIncomingMessages,
  hasReviewPendingIncomingMessages,
} from "./incomingMessageSummary";

function createSummary(overrides: Partial<IncomingMessageSummary> = {}): IncomingMessageSummary {
  return {
    queued: 0,
    processing: 0,
    awaitingReview: 0,
    ...overrides,
  };
}

describe("hasPendingIncomingMessages", () => {
  it("returns true when queued items exist", () => {
    expect(hasPendingIncomingMessages(createSummary({ queued: 2 }))).toBe(true);
  });

  it("returns true when processing items exist", () => {
    expect(hasPendingIncomingMessages(createSummary({ processing: 1 }))).toBe(true);
  });

  it("returns true when review-pending items exist", () => {
    expect(hasPendingIncomingMessages(createSummary({ awaitingReview: 3 }))).toBe(true);
  });

  it("returns false when all unresolved counts are zero", () => {
    expect(hasPendingIncomingMessages(createSummary())).toBe(false);
  });
});

describe("hasReviewPendingIncomingMessages", () => {
  it("returns true when awaiting-review items exist", () => {
    expect(hasReviewPendingIncomingMessages(createSummary({ awaitingReview: 2 }))).toBe(true);
  });

  it("returns false when only queue processing remains", () => {
    expect(hasReviewPendingIncomingMessages(createSummary({ queued: 1, processing: 1 }))).toBe(false);
  });
});

describe("decrementAwaitingReviewSummary", () => {
  it("reduces awaiting-review count without affecting other buckets", () => {
    expect(
      decrementAwaitingReviewSummary(
        createSummary({ queued: 2, processing: 1, awaitingReview: 4 }),
        2
      )
    ).toEqual({
      queued: 2,
      processing: 1,
      awaitingReview: 2,
    });
  });

  it("clamps the awaiting-review count at zero", () => {
    expect(decrementAwaitingReviewSummary(createSummary({ awaitingReview: 1 }), 3)).toEqual({
      queued: 0,
      processing: 0,
      awaitingReview: 0,
    });
  });
});
