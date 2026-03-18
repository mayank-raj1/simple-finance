"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getIncomingMessageSummaryRequest,
  processIncomingMessagesRequest,
} from "@/lib/services/incomingMessageClientService";
import { IncomingMessageSummary } from "@/lib/types/incomingMessage";
import { bootstrapIncomingReviewStatus } from "@/contexts/incomingReviewStatusBootstrap";
import {
  EMPTY_INCOMING_MESSAGE_SUMMARY,
  hasPendingIncomingMessages,
  hasReviewPendingIncomingMessages,
} from "@/lib/utils/incomingMessageSummary";
const SUMMARY_REFRESH_INTERVAL_MS = 30_000;

interface IncomingReviewStatusContextValue {
  summary: IncomingMessageSummary;
  loading: boolean;
  hasPendingItems: boolean;
  hasReviewPendingItems: boolean;
  refreshSummary: () => Promise<IncomingMessageSummary>;
  processIncomingQueue: () => Promise<IncomingMessageSummary>;
  syncSummary: (summary: IncomingMessageSummary) => void;
}

const IncomingReviewStatusContext = createContext<IncomingReviewStatusContextValue | undefined>(
  undefined
);

function getClientTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function IncomingReviewStatusProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: React.ReactNode;
}) {
  const [summary, setSummary] = useState<IncomingMessageSummary>(EMPTY_INCOMING_MESSAGE_SUMMARY);
  const [loading, setLoading] = useState(false);
  const autoProcessedUserIdRef = useRef<string | null>(null);

  const refreshSummary = useCallback(async () => {
    const nextSummary = await getIncomingMessageSummaryRequest();
    setSummary(nextSummary);
    return nextSummary;
  }, []);

  const processIncomingQueue = useCallback(async () => {
    const processResult = await processIncomingMessagesRequest(getClientTimezone());
    setSummary(processResult.summary);
    return processResult.summary;
  }, []);

  const syncSummary = useCallback((nextSummary: IncomingMessageSummary) => {
    setSummary(nextSummary);
  }, []);

  useEffect(() => {
    if (!userId) {
      autoProcessedUserIdRef.current = null;
      setSummary(EMPTY_INCOMING_MESSAGE_SUMMARY);
      setLoading(false);
      return;
    }

    if (autoProcessedUserIdRef.current === userId) {
      return;
    }

    autoProcessedUserIdRef.current = userId;
    let cancelled = false;
    setLoading(true);

    void bootstrapIncomingReviewStatus({
      loadSummary: getIncomingMessageSummaryRequest,
      processQueue: async () => {
        const processResult = await processIncomingMessagesRequest(getClientTimezone());
        return processResult.summary;
      },
      applySummary: (nextSummary) => {
        setSummary(nextSummary);
      },
      isCancelled: () => cancelled,
      onProcessError: (error) => {
        console.warn("Incoming message auto-processing failed", error);
      },
      onSummaryError: (error) => {
        console.warn("Incoming message summary refresh failed", error);
      },
    }).finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let active = true;

    const refreshIfVisible = async () => {
      if (!active || document.visibilityState !== "visible") {
        return;
      }

      try {
        const nextSummary = await getIncomingMessageSummaryRequest();
        if (active) {
          setSummary(nextSummary);
        }
      } catch (error) {
        console.warn("Incoming message summary refresh failed", error);
      }
    };

    const intervalId = window.setInterval(() => {
      void refreshIfVisible();
    }, SUMMARY_REFRESH_INTERVAL_MS);

    const handleFocus = () => {
      void refreshIfVisible();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshIfVisible();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [userId]);

  const value = useMemo<IncomingReviewStatusContextValue>(
    () => ({
      summary,
      loading,
      hasPendingItems: hasPendingIncomingMessages(summary),
      hasReviewPendingItems: hasReviewPendingIncomingMessages(summary),
      refreshSummary: async () => {
        setLoading(true);
        try {
          return await refreshSummary();
        } finally {
          setLoading(false);
        }
      },
      processIncomingQueue: async () => {
        setLoading(true);
        try {
          return await processIncomingQueue();
        } finally {
          setLoading(false);
        }
      },
      syncSummary,
    }),
    [loading, processIncomingQueue, refreshSummary, summary, syncSummary]
  );

  return (
    <IncomingReviewStatusContext.Provider value={value}>
      {children}
    </IncomingReviewStatusContext.Provider>
  );
}

export function useIncomingReviewStatus() {
  const context = useContext(IncomingReviewStatusContext);
  if (!context) {
    throw new Error("useIncomingReviewStatus must be used within an IncomingReviewStatusProvider");
  }

  return context;
}
