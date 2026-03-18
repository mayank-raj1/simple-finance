import { describe, expect, it } from "vitest";
import { getIncomingReviewBannerCopy } from "./IncomingReviewBanner";
import type { IncomingMessageSummary } from "@/lib/types/incomingMessage";

function createSummary(overrides: Partial<IncomingMessageSummary> = {}): IncomingMessageSummary {
  return {
    queued: 0,
    processing: 0,
    awaitingReview: 0,
    ...overrides,
  };
}

describe("getIncomingReviewBannerCopy", () => {
  it("uses queued copy when items are only waiting in the queue", () => {
    expect(getIncomingReviewBannerCopy(createSummary({ queued: 4 }))).toEqual({
      body: "4 waiting in queue",
    });
  });

  it("uses processing copy when background processing is active", () => {
    expect(getIncomingReviewBannerCopy(createSummary({ queued: 2, processing: 3 }))).toEqual({
      body: "3 processing now",
    });
  });

  it("prioritizes awaiting-review copy when reviewable items exist", () => {
    expect(
      getIncomingReviewBannerCopy(
        createSummary({
          queued: 1,
          processing: 2,
          awaitingReview: 5,
        })
      )
    ).toEqual({
      body: "5 ready for review",
    });
  });
});
