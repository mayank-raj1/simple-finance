"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  deleteMerchantMapping,
  listMerchantMappings,
} from "@/lib/services/merchantMappingService";
import { MerchantMapping } from "@/lib/types/merchantMapping";

export function useMerchantMappings(limitCount: number = 100) {
  const { user } = useAuth();
  const [mappings, setMappings] = useState<MerchantMapping[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setMappings([]);
      return;
    }

    try {
      setLoading(true);
      const nextMappings = await listMerchantMappings(user.uid, limitCount);
      setMappings(nextMappings);
      setError(null);
    } catch (fetchError) {
      const nextError = fetchError as Error;
      setError(nextError);
    } finally {
      setLoading(false);
    }
  }, [limitCount, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = useCallback(
    async (mappingId: string) => {
      if (!user) throw new Error("Not authenticated");
      await deleteMerchantMapping(user.uid, mappingId);
      await refresh();
    },
    [refresh, user]
  );

  return {
    mappings,
    loading,
    error,
    refresh,
    remove,
  };
}
