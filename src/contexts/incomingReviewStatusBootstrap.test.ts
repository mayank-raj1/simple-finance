import { describe, expect, it, vi } from "vitest";
import type { IncomingMessageSummary } from "@/lib/types/incomingMessage";
import { bootstrapIncomingReviewStatus } from "./incomingReviewStatusBootstrap";

function createSummary(overrides: Partial<IncomingMessageSummary> = {}): IncomingMessageSummary {
  return {
    queued: 0,
    processing: 0,
    awaitingReview: 0,
    ...overrides,
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });

  return {
    promise,
    resolve,
    reject,
  };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("bootstrapIncomingReviewStatus", () => {
  it("applies summary first and then replaces it with the process result", async () => {
    const initialSummary = createSummary({ awaitingReview: 2 });
    const processedSummary = createSummary({ awaitingReview: 3 });
    const summaryDeferred = createDeferred<IncomingMessageSummary>();
    const processDeferred = createDeferred<IncomingMessageSummary>();
    const applySummary = vi.fn();
    const loadSummary = vi.fn(() => summaryDeferred.promise);
    const processQueue = vi.fn(() => processDeferred.promise);

    const run = bootstrapIncomingReviewStatus({
      loadSummary,
      processQueue,
      applySummary,
    });

    expect(loadSummary).toHaveBeenCalledTimes(1);
    expect(processQueue).not.toHaveBeenCalled();

    summaryDeferred.resolve(initialSummary);
    await flushMicrotasks();

    expect(applySummary).toHaveBeenNthCalledWith(1, initialSummary);
    expect(processQueue).toHaveBeenCalledTimes(1);

    processDeferred.resolve(processedSummary);
    await run;

    expect(applySummary).toHaveBeenNthCalledWith(2, processedSummary);
  });

  it("falls back to the process result when the first summary request fails", async () => {
    const processedSummary = createSummary({ queued: 1, awaitingReview: 1 });
    const applySummary = vi.fn();
    const loadSummary = vi
      .fn<() => Promise<IncomingMessageSummary>>()
      .mockRejectedValueOnce(new Error("summary failed"));
    const processQueue = vi.fn().mockResolvedValue(processedSummary);
    const onSummaryError = vi.fn();

    await bootstrapIncomingReviewStatus({
      loadSummary,
      processQueue,
      applySummary,
      onSummaryError,
    });

    expect(onSummaryError).toHaveBeenCalledTimes(1);
    expect(processQueue).toHaveBeenCalledTimes(1);
    expect(applySummary).toHaveBeenCalledTimes(1);
    expect(applySummary).toHaveBeenCalledWith(processedSummary);
  });

  it("keeps the already loaded summary when processing later fails", async () => {
    const initialSummary = createSummary({ awaitingReview: 4 });
    const applySummary = vi.fn();
    const loadSummary = vi.fn().mockResolvedValue(initialSummary);
    const processQueue = vi.fn().mockRejectedValue(new Error("process failed"));
    const onProcessError = vi.fn();

    await bootstrapIncomingReviewStatus({
      loadSummary,
      processQueue,
      applySummary,
      onProcessError,
    });

    expect(applySummary).toHaveBeenCalledTimes(1);
    expect(applySummary).toHaveBeenCalledWith(initialSummary);
    expect(onProcessError).toHaveBeenCalledTimes(1);
  });

  it("retries summary after a process failure when no summary was applied yet", async () => {
    const fallbackSummary = createSummary({ processing: 1 });
    const applySummary = vi.fn();
    const loadSummary = vi
      .fn<() => Promise<IncomingMessageSummary>>()
      .mockRejectedValueOnce(new Error("summary failed"))
      .mockResolvedValueOnce(fallbackSummary);
    const processQueue = vi.fn().mockRejectedValue(new Error("process failed"));

    await bootstrapIncomingReviewStatus({
      loadSummary,
      processQueue,
      applySummary,
    });

    expect(loadSummary).toHaveBeenCalledTimes(2);
    expect(applySummary).toHaveBeenCalledTimes(1);
    expect(applySummary).toHaveBeenCalledWith(fallbackSummary);
  });
});
