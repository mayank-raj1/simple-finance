"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getImportSources,
  createImportSource,
  updateImportSource,
  deleteImportSource,
} from "@/lib/services/importSourceService";
import { ImportSource, ImportSourceFormData } from "@/lib/types/income";

export function useImportSources() {
  const { user } = useAuth();
  const [sources, setSources] = useState<ImportSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchSources = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getImportSources(user.uid);
      setSources(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  const addSource = async (data: ImportSourceFormData) => {
    if (!user) throw new Error("Not authenticated");
    const id = await createImportSource(user.uid, data);
    await fetchSources();
    return id;
  };

  const editSource = async (id: string, data: Partial<ImportSourceFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateImportSource(user.uid, id, data);
    await fetchSources();
  };

  const removeSource = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteImportSource(user.uid, id);
    await fetchSources();
  };

  return {
    sources,
    loading,
    error,
    addSource,
    editSource,
    removeSource,
    refetch: fetchSources,
  };
}
