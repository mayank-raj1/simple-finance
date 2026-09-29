"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getOnboardingSurvey,
  requestOnboardingPlanGeneration,
  saveOnboardingSurvey,
} from "@/lib/services/onboardingSurveyService";
import type { OnboardingStepIndex, OnboardingSurveyData } from "@/lib/types/onboarding";
import {
  createDefaultOnboardingSurvey,
  normalizeOnboardingSurvey,
} from "@/lib/utils/onboardingSurvey";

interface UseOnboardingSurveyResult {
  survey: OnboardingSurveyData;
  setSurvey: Dispatch<SetStateAction<OnboardingSurveyData>>;
  loading: boolean;
  saving: boolean;
  error: Error | null;
  saveProgress: (
    nextSurvey: OnboardingSurveyData,
    nextStep?: OnboardingStepIndex
  ) => Promise<OnboardingSurveyData>;
  requestPlanGeneration: (nextSurvey: OnboardingSurveyData) => Promise<OnboardingSurveyData>;
  refetch: () => Promise<void>;
}

export function useOnboardingSurvey(): UseOnboardingSurveyResult {
  const { user, userProfile } = useAuth();
  const profileCurrency = userProfile?.currency || "USD";
  const [survey, setSurvey] = useState<OnboardingSurveyData>(() =>
    createDefaultOnboardingSurvey(profileCurrency)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!user) {
      setSurvey(createDefaultOnboardingSurvey(profileCurrency));
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const storedSurvey = await getOnboardingSurvey(user.uid);
      setSurvey(normalizeOnboardingSurvey(storedSurvey, profileCurrency));
      setError(null);
    } catch (fetchError) {
      setError(fetchError as Error);
    } finally {
      setLoading(false);
    }
  }, [profileCurrency, user]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const saveProgress = useCallback(
    async (
      nextSurvey: OnboardingSurveyData,
      nextStep: OnboardingStepIndex = nextSurvey.currentStep
    ): Promise<OnboardingSurveyData> => {
      if (!user) {
        throw new Error("Not authenticated");
      }

      const normalized = normalizeOnboardingSurvey(
        { ...nextSurvey, currentStep: nextStep },
        profileCurrency
      );

      setSaving(true);
      try {
        await saveOnboardingSurvey(user.uid, normalized, nextStep);
        setSurvey(normalized);
        setError(null);
        return normalized;
      } catch (saveError) {
        setError(saveError as Error);
        throw saveError;
      } finally {
        setSaving(false);
      }
    },
    [profileCurrency, user]
  );

  const requestPlanGeneration = useCallback(
    async (nextSurvey: OnboardingSurveyData): Promise<OnboardingSurveyData> => {
      if (!user) {
        throw new Error("Not authenticated");
      }

      const normalized = normalizeOnboardingSurvey(
        {
          ...nextSurvey,
          currentStep: 6,
          generationStatus: "requested",
        },
        profileCurrency
      );

      setSaving(true);
      try {
        await requestOnboardingPlanGeneration(user.uid, normalized);
        setSurvey(normalized);
        setError(null);
        return normalized;
      } catch (generationError) {
        setError(generationError as Error);
        setSurvey({ ...normalized, generationStatus: "error" });
        throw generationError;
      } finally {
        setSaving(false);
      }
    },
    [profileCurrency, user]
  );

  return {
    survey,
    setSurvey,
    loading,
    saving,
    error,
    saveProgress,
    requestPlanGeneration,
    refetch,
  };
}
