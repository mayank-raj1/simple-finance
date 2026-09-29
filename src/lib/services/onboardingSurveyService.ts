import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from "@/lib/firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import {
  ONBOARDING_SURVEY_VERSION,
  type OnboardingStepIndex,
  type OnboardingSurveyData,
} from "@/lib/types/onboarding";
import { stripUndefinedFields } from "@/lib/utils/firestoreData";

const ONBOARDING_COLLECTION = "onboarding";
const SURVEY_DOC_ID = "survey";
const PLAN_GENERATION_REQUESTS_COLLECTION = "planGenerationRequests";
const LATEST_PLAN_GENERATION_REQUEST_DOC_ID = "latest";

function getOnboardingSurveyRef(userId: string) {
  return doc(getDb(), "users", userId, ONBOARDING_COLLECTION, SURVEY_DOC_ID);
}

function getUserRef(userId: string) {
  return doc(getDb(), "users", userId);
}

function getLatestPlanGenerationRequestRef(userId: string) {
  return doc(
    getDb(),
    "users",
    userId,
    PLAN_GENERATION_REQUESTS_COLLECTION,
    LATEST_PLAN_GENERATION_REQUEST_DOC_ID
  );
}

function toWritableSurveyPayload(survey: OnboardingSurveyData): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ...survey,
    version: ONBOARDING_SURVEY_VERSION,
  };

  delete payload.createdAt;
  delete payload.completedAt;
  delete payload.generationRequestedAt;
  delete payload.updatedAt;

  return stripUndefinedFields(payload) as Record<string, unknown>;
}

export async function getOnboardingSurvey(
  userId: string
): Promise<Partial<OnboardingSurveyData> | null> {
  const snapshot = await getDoc(getOnboardingSurveyRef(userId));

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as Partial<OnboardingSurveyData>;
}

export async function saveOnboardingSurvey(
  userId: string,
  survey: OnboardingSurveyData,
  currentStep: OnboardingStepIndex = survey.currentStep
): Promise<void> {
  const surveyRef = getOnboardingSurveyRef(userId);
  const existing = await getDoc(surveyRef);

  await setDoc(
    surveyRef,
    {
      ...toWritableSurveyPayload({ ...survey, currentStep }),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true }
  );
}

export async function requestOnboardingPlanGeneration(
  userId: string,
  survey: OnboardingSurveyData
): Promise<void> {
  const db = getDb();
  const surveyRef = getOnboardingSurveyRef(userId);
  const userRef = getUserRef(userId);
  const planRequestRef = getLatestPlanGenerationRequestRef(userId);
  const existing = await getDoc(surveyRef);
  const batch = writeBatch(db);

  batch.set(
    surveyRef,
    {
      ...toWritableSurveyPayload({
        ...survey,
        currentStep: 6,
        generationStatus: "requested",
      }),
      completedAt: serverTimestamp(),
      generationRequestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true }
  );

  batch.set(
    planRequestRef,
    {
      source: "onboarding",
      status: "requested",
      surveyVersion: ONBOARDING_SURVEY_VERSION,
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  batch.set(
    userRef,
    {
      onboardedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
}
