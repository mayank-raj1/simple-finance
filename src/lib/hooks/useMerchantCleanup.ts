"use client";

import { useCallback, useState } from "react";
import {
  cleanupMerchantBatchRequest,
  cleanupMerchantRequest,
} from "@/lib/services/aiImportClientService";
import {
  CleanupBatchItem,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";

export function useMerchantCleanup() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const cleanupOne = useCallback(
    async (input: {
      userId: string;
      rawDescription: string;
      overrideCleanedName?: string;
      categoryId?: string | null;
      applyToExistingTransactions?: boolean;
    }): Promise<MerchantCleanupResult> => {
      try {
        setLoading(true);
        const result = await cleanupMerchantRequest(input);
        setError(null);
        return result;
      } catch (cleanupError) {
        const nextError = cleanupError as Error;
        setError(nextError);
        throw nextError;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const cleanupBatch = useCallback(
    async (
      userId: string,
      items: CleanupBatchItem[],
      options?: {
        includeCategorization?: boolean;
        importSourceId?: string | null;
      }
    ): Promise<Record<string, MerchantCleanupResult>> => {
      try {
        setLoading(true);
        const result = await cleanupMerchantBatchRequest(userId, items, options);
        setError(null);
        return result;
      } catch (cleanupError) {
        const nextError = cleanupError as Error;
        setError(nextError);
        throw nextError;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return {
    cleanupOne,
    cleanupBatch,
    loading,
    error,
  };
}
