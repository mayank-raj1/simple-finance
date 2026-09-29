import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import { DEFAULT_CATEGORIES } from "@/lib/data/defaultCategories";
import { validateOnboardingStep } from "@/lib/utils/onboardingSurvey";
import type { OnboardingStepIndex } from "@/lib/types/onboarding";
import { getDefaultCategoryDocId } from "@/lib/services/categoryService";
import { DEMO_USER_ID } from "./config";
import { FakeStore } from "./fakeFirestore";
import { demoCategoryId } from "./merchants";
import { buildDemoOnboardingSurvey, seedDemoStore } from "./seedData";

const NOW = new Date(2026, 8, 27, 15, 30);
const USER = `users/${DEMO_USER_ID}`;

function seed(now = NOW) {
  const store = new FakeStore();
  const summary = seedDemoStore(store, now);
  return { store, summary };
}

describe("seedDemoStore", () => {
  it("is deterministic for a given day", () => {
    const first = seed().store.serialize();
    const second = seed().store.serialize();
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it("uses the same deterministic category ids as the category service", () => {
    for (const category of DEFAULT_CATEGORIES) {
      expect(demoCategoryId(category.name)).toBe(getDefaultCategoryDocId(category));
    }
  });

  it("generates ~6 months of history with no future-dated transactions", () => {
    const { store, summary } = seed();
    const transactions = store.listCollection(`${USER}/transactions`).map(([, data]) => data);

    expect(summary.transactionCount).toBeGreaterThan(300);
    expect(summary.transactionCount).toBeLessThan(600);

    const endOfToday = new Date(2026, 8, 27, 23, 59, 59, 999).getTime();
    const dates = transactions.map((tx) => (tx.date as Timestamp).toMillis());
    expect(Math.max(...dates)).toBeLessThanOrEqual(endOfToday);
    expect(Math.min(...dates)).toBeLessThan(new Date(2026, 3, 1).getTime());

    const categoryIds = new Set(store.listCollection(`${USER}/categories`).map(([id]) => id));
    for (const tx of transactions) {
      expect(Number.isInteger(tx.amount)).toBe(true);
      expect(tx.amount as number).toBeGreaterThan(0);
      if (tx.categoryId) expect(categoryIds.has(tx.categoryId as string)).toBe(true);
    }
  });

  it("keeps recurring schedules consistent with generated occurrences", () => {
    const { store } = seed();
    const transactions = store.listCollection(`${USER}/transactions`);
    const schedules = store.listCollection(`${USER}/recurringTransactions`);

    expect(schedules.length).toBeGreaterThan(8);
    for (const [id, schedule] of schedules) {
      const occurrences = transactions.filter(([, tx]) => tx.recurringTransactionId === id);
      expect(occurrences.length).toBeGreaterThan(0);
      const next = (schedule.nextOccurrenceDate as Timestamp).toMillis();
      const last = (schedule.lastGeneratedDate as Timestamp).toMillis();
      expect(next).toBeGreaterThan(last);
      if (schedule.isActive) {
        expect(next).toBeGreaterThan(NOW.getTime() - 24 * 60 * 60 * 1000);
      }
    }
    expect(schedules.some(([, schedule]) => schedule.isActive === false)).toBe(true);
  });

  it("seeds a pending review queue, an un-onboarded profile and a valid survey", () => {
    const { store, summary } = seed();
    const profile = store.getDoc(USER)!;
    expect(profile.onboardedAt).toBeNull();

    const incoming = store.listCollection(`${USER}/incomingMessages`);
    expect(incoming).toHaveLength(summary.incomingCount);
    expect(incoming.every(([, message]) => message.status === "awaiting_review")).toBe(true);

    const survey = buildDemoOnboardingSurvey(NOW);
    for (const step of [0, 1, 2, 3, 4, 5, 6] as OnboardingStepIndex[]) {
      expect(validateOnboardingStep(survey, step).errors).toEqual([]);
    }
  });
});
