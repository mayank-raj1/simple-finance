/**
 * Demo seed data: ~6 months of realistic history for a single US persona
 * ("Alex Rivera", a 29-year-old product designer in Austin, TX).
 *
 * Everything is generated relative to `now` with a seeded PRNG, so the data never goes stale
 * and is identical for every visitor on a given day.
 */
import { Timestamp } from "firebase/firestore";
import { DEFAULT_CATEGORIES } from "@/lib/data/defaultCategories";
import {
  formatOccurrenceKey,
  getDueOccurrenceDates,
  getNextOccurrenceDate,
  getRecurringAnchorDate,
  normalizeDateOnly,
} from "@/lib/services/recurringTransactionMath";
import type { RecurringFrequency } from "@/lib/types/recurring";
import type { OnboardingSurveyData } from "@/lib/types/onboarding";
import type { RuleFormData } from "@/lib/types/rule";
import { DEMO_USER_DISPLAY_NAME, DEMO_USER_EMAIL, DEMO_USER_ID } from "./config";
import { buildDemoChatReply, type DemoLedgerEntry } from "./demoAi";
import type { DocumentData, FakeStore } from "./fakeFirestore";
import { DEMO_MERCHANTS, demoCategory, type DemoMerchantKey } from "./merchants";

const USER_PATH = `users/${DEMO_USER_ID}`;
const SEED = 20260927;
const HISTORY_MONTHS = 6;

export const DEMO_IMPORT_SOURCES = {
  chase: { id: "demo-source-chase", name: "Chase Sapphire", type: "credit_card" as const, color: "#2563EB", icon: "credit-card" },
  checking: { id: "demo-source-checking", name: "Wells Fargo Checking", type: "debit" as const, color: "#DC2626", icon: "landmark" },
};
type SourceKey = keyof typeof DEMO_IMPORT_SOURCES;

export const DEMO_TAGS = {
  vacation: { id: "demo-tag-vacation", name: "Vacation", color: "#14B8A6" },
  dateNight: { id: "demo-tag-date-night", name: "Date Night", color: "#EC4899" },
  work: { id: "demo-tag-work", name: "Work Expense", color: "#3B82F6" },
  taxDeductible: { id: "demo-tag-tax", name: "Tax Deductible", color: "#22C55E" },
  reimbursable: { id: "demo-tag-reimbursable", name: "Reimbursable", color: "#F97316" },
};
type TagKey = keyof typeof DEMO_TAGS;

/** Monthly budget targets (cents) for categories the persona actively budgets. */
const CATEGORY_BUDGETS: Record<string, number> = {
  "Rent/Mortgage": 185000,
  Utilities: 20000,
  Insurance: 13000,
  Subscriptions: 25000,
  "Phone/Internet": 16000,
  Groceries: 55000,
  "Dining Out": 38000,
  Transportation: 22000,
  Shopping: 25000,
  Entertainment: 10000,
  Healthcare: 8000,
  "Personal Care": 7000,
  Travel: 30000,
  "Gifts & Donations": 5000,
  "Loan Payment": 32000,
  "Savings Transfer": 40000,
  Investment: 50000,
};

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Random {
  next(): number;
  int(min: number, max: number): number;
  cents(minDollars: number, maxDollars: number): number;
  pick<T>(items: readonly T[]): T;
  chance(probability: number): boolean;
}

function createRandom(seed: number): Random {
  const next = mulberry32(seed);
  return {
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    cents: (minDollars, maxDollars) =>
      Math.round((minDollars + next() * (maxDollars - minDollars)) * 100),
    pick: (items) => items[Math.floor(next() * items.length)],
    chance: (probability) => next() < probability,
  };
}

// ---------------------------------------------------------------------------
// Date helpers (local noon avoids timezone edge cases for user-facing dates)
// ---------------------------------------------------------------------------

function localNoon(year: number, month: number, day: number): Date {
  return new Date(year, month, day, 12, 0, 0, 0);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function ts(date: Date): Timestamp {
  return Timestamp.fromDate(date);
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

export interface DemoSeedSummary {
  transactionCount: number;
  recurringCount: number;
  incomingCount: number;
}

export function seedDemoStore(store: FakeStore, now: Date = new Date()): DemoSeedSummary {
  const random = createRandom(SEED);
  const today = localNoon(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const historyStart = localNoon(now.getFullYear(), now.getMonth() - HISTORY_MONTHS, 1);
  const accountCreatedAt = addDays(historyStart, -3);
  const collectionPaths = new Set<string>();
  const ledger: DemoLedgerEntry[] = [];

  const put = (path: string, data: DocumentData) => {
    store.writeRaw(path, data);
    collectionPaths.add(path.slice(0, path.lastIndexOf("/")));
  };

  // --- User profile --------------------------------------------------------
  put(USER_PATH, {
    email: DEMO_USER_EMAIL,
    displayName: DEMO_USER_DISPLAY_NAME,
    photoURL: null,
    currency: "USD",
    dateFormat: "MM/dd/yyyy",
    createdAt: ts(accountCreatedAt),
    updatedAt: ts(today),
    onboardedAt: null,
    incomingMessageSettings: {
      defaultImportSourceId: DEMO_IMPORT_SOURCES.chase.id,
      autoImportReady: false,
      activeTokenHash: null,
      tokenCreatedAt: null,
      tokenLastUsedAt: null,
    },
  });

  // --- Categories ----------------------------------------------------------
  DEFAULT_CATEGORIES.forEach((category, index) => {
    const { id } = demoCategory(category.name);
    put(`${USER_PATH}/categories/${id}`, {
      ...category,
      budgetAmount: CATEGORY_BUDGETS[category.name] ?? 0,
      order: index,
      createdAt: ts(accountCreatedAt),
      updatedAt: ts(accountCreatedAt),
    });
  });

  // --- Import sources ------------------------------------------------------
  const chaseWeights: Record<string, number> = {
    [demoCategory("Dining Out").id]: 0.32,
    [demoCategory("Groceries").id]: 0.21,
    [demoCategory("Shopping").id]: 0.18,
    [demoCategory("Transportation").id]: 0.12,
  };
  (Object.keys(DEMO_IMPORT_SOURCES) as SourceKey[]).forEach((key, index) => {
    const source = DEMO_IMPORT_SOURCES[key];
    put(`${USER_PATH}/importSources/${source.id}`, {
      name: source.name,
      type: source.type,
      color: source.color,
      icon: source.icon,
      categoryWeights: key === "chase" ? chaseWeights : {},
      defaultCategory: null,
      lastUsedAt: ts(addDays(today, -2)),
      createdAt: ts(addDays(accountCreatedAt, index)),
      updatedAt: ts(addDays(today, -2)),
    });
  });

  // --- Tags ----------------------------------------------------------------
  Object.values(DEMO_TAGS).forEach((tag) => {
    put(`${USER_PATH}/tags/${tag.id}`, {
      name: tag.name,
      color: tag.color,
      createdAt: ts(accountCreatedAt),
      updatedAt: ts(accountCreatedAt),
    });
  });

  // --- Rules ---------------------------------------------------------------
  const rules: Array<RuleFormData & { id: string }> = [
    {
      id: "demo-rule-rideshare",
      name: "Rideshare is Transportation",
      enabled: true,
      conditions: [
        { field: "name", operator: "contains", value: "uber" },
        { field: "name", operator: "contains", value: "lyft" },
      ],
      conditionLogic: "OR",
      actions: [{ type: "setCategory", value: demoCategory("Transportation").id }],
    },
    {
      id: "demo-rule-freelance",
      name: "Upwork payouts are Freelance income",
      enabled: true,
      conditions: [{ field: "cleanedMerchant", operator: "equals", value: "Upwork" }],
      conditionLogic: "AND",
      actions: [
        { type: "setCategory", value: demoCategory("Freelance").id },
        { type: "addTag", value: DEMO_TAGS.work.id },
      ],
    },
    {
      id: "demo-rule-card-payment",
      name: "Hide credit card payments",
      enabled: true,
      conditions: [{ field: "name", operator: "contains", value: "card payment" }],
      conditionLogic: "AND",
      actions: [{ type: "exclude", value: "true" }],
    },
  ];
  rules.forEach(({ id, ...rule }, order) => {
    put(`${USER_PATH}/rules/${id}`, {
      ...rule,
      order,
      createdAt: ts(addDays(accountCreatedAt, 5)),
      updatedAt: ts(addDays(accountCreatedAt, 5)),
    });
  });

  // --- Transactions --------------------------------------------------------
  let sequence = 0;
  const addTransaction = (input: {
    date: Date;
    merchant: DemoMerchantKey;
    amount: number;
    source?: SourceKey;
    tags?: TagKey[];
    notes?: string;
    excluded?: boolean;
    uncategorized?: boolean;
    categorization?: { source: "memory" | "ai" | "rule" | "user"; confidence: number };
    id?: string;
    extra?: DocumentData;
  }) => {
    if (input.date.getTime() > endOfToday.getTime()) return;
    const merchant = DEMO_MERCHANTS[input.merchant];
    const type = merchant.type ?? "expense";
    const category = input.uncategorized ? null : demoCategory(merchant.category);
    const source = DEMO_IMPORT_SOURCES[input.source ?? (type === "income" ? "checking" : "chase")];
    const categorization =
      input.categorization ??
      (random.chance(0.8)
        ? { source: "memory" as const, confidence: 0.95 + random.next() * 0.04 }
        : { source: "ai" as const, confidence: 0.72 + random.next() * 0.2 });
    const confidence = input.uncategorized ? 0.31 : Number(categorization.confidence.toFixed(2));
    const tier = input.uncategorized ? "red" : confidence >= 0.8 ? "green" : confidence >= 0.6 ? "yellow" : "red";
    sequence += 1;
    const id = input.id ?? `demo-tx-${toIsoDate(input.date).replaceAll("-", "")}-${String(sequence).padStart(4, "0")}`;
    const createdAt = addDays(input.date, 1);

    put(`${USER_PATH}/transactions/${id}`, {
      type,
      name: merchant.cleanedName,
      amount: input.amount,
      currency: "USD",
      date: ts(input.date),
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? null,
      categoryColor: category?.color ?? null,
      tagIds: (input.tags ?? []).map((tag) => DEMO_TAGS[tag].id),
      notes: input.notes ?? null,
      excluded: input.excluded ?? false,
      rawDescription: random.pick(merchant.rawDescriptions),
      cleanedMerchant: merchant.cleanedName,
      categorizationConfidence: confidence,
      categorizationSource: input.uncategorized ? "fallback" : categorization.source,
      categorizationTier: tier,
      importSourceId: source.id,
      importSourceName: source.name,
      createdAt: ts(createdAt.getTime() > today.getTime() ? today : createdAt),
      updatedAt: ts(createdAt.getTime() > today.getTime() ? today : createdAt),
      ...input.extra,
    });

    if (!(input.excluded ?? false)) {
      ledger.push({
        date: input.date,
        type,
        amount: input.amount,
        categoryName: category?.name ?? "Uncategorized",
        merchant: merchant.cleanedName,
      });
    }
  };

  for (let monthOffset = HISTORY_MONTHS; monthOffset >= 0; monthOffset -= 1) {
    const monthStart = localNoon(now.getFullYear(), now.getMonth() - monthOffset, 1);
    const year = monthStart.getFullYear();
    const month = monthStart.getMonth();
    const isCurrentMonth = monthOffset === 0;
    const lastDay = isCurrentMonth ? today.getDate() : daysInMonth(year, month);
    const day = (min = 1, max = lastDay) => localNoon(year, month, random.int(min, Math.max(min, Math.min(max, lastDay))));
    const monthlyCount = (count: number) => (isCurrentMonth ? Math.max(1, Math.round((count * lastDay) / daysInMonth(year, month))) : count);
    const isSummer = month >= 5 && month <= 8;

    // Groceries
    for (let i = 0; i < monthlyCount(7); i += 1) {
      addTransaction({
        date: day(),
        merchant: random.pick(["heb", "heb", "heb", "traderJoes", "traderJoes", "wholeFoods"] as const),
        amount: random.cents(38, 135),
        source: random.chance(0.3) ? "checking" : "chase",
      });
    }

    // Dining out & coffee (trending up this month to make pacing interesting)
    const diningCount = monthlyCount(isCurrentMonth ? 12 : 9);
    for (let i = 0; i < diningCount; i += 1) {
      addTransaction({
        date: day(),
        merchant: random.pick(["chipotle", "torchys", "sweetgreen", "doordash", "doordash"] as const),
        amount: random.cents(12, 48),
      });
    }
    addTransaction({ date: day(5, 28), merchant: "uchi", amount: random.cents(96, 148), tags: ["dateNight"], notes: "Anniversary dinner" });
    for (let i = 0; i < monthlyCount(8); i += 1) {
      addTransaction({
        date: day(),
        merchant: random.pick(["starbucks", "meritCoffee", "meritCoffee"] as const),
        amount: random.cents(4.75, 7.8),
      });
    }

    // Transportation
    for (let i = 0; i < monthlyCount(3); i += 1) {
      const clientMeeting = random.chance(0.3);
      addTransaction({
        date: day(),
        merchant: "uber",
        amount: random.cents(14, 32),
        categorization: { source: "rule", confidence: 1 },
        tags: clientMeeting ? ["work", "reimbursable"] : undefined,
        notes: clientMeeting ? "Client meeting downtown" : undefined,
      });
    }
    addTransaction({ date: day(), merchant: "lyft", amount: random.cents(11, 26), categorization: { source: "rule", confidence: 1 } });
    for (let i = 0; i < monthlyCount(2); i += 1) {
      addTransaction({ date: day(), merchant: "shell", amount: random.cents(38, 56) });
    }
    addTransaction({ date: day(), merchant: "capMetro", amount: 250, source: "checking" });

    // Shopping
    for (let i = 0; i < monthlyCount(3); i += 1) {
      addTransaction({ date: day(), merchant: "amazon", amount: random.cents(12, 85) });
    }
    addTransaction({ date: day(), merchant: "target", amount: random.cents(25, 90) });
    if (monthOffset % 2 === 0) addTransaction({ date: day(), merchant: "uniqlo", amount: random.cents(60, 120) });
    if (monthOffset === 4) addTransaction({ date: day(), merchant: "rei", amount: 18940, notes: "Camping gear" });

    // Entertainment
    addTransaction({ date: day(), merchant: "amc", amount: random.cents(18, 32) });
    if (monthOffset % 2 === 1) addTransaction({ date: day(), merchant: "steam", amount: random.cents(20, 60) });
    if (monthOffset === 2) addTransaction({ date: day(), merchant: "ticketmaster", amount: 16450, tags: ["dateNight"] });

    // Utilities (seasonal)
    addTransaction({
      date: localNoon(year, month, 14),
      merchant: "austinEnergy",
      amount: isSummer ? random.cents(155, 190) : random.cents(88, 120),
      source: "checking",
    });
    addTransaction({ date: localNoon(year, month, 18), merchant: "texasGas", amount: random.cents(32, 58), source: "checking" });

    // Health & personal care
    addTransaction({ date: day(), merchant: "cvs", amount: random.cents(12, 40) });
    if (monthOffset % 3 === 0) addTransaction({ date: day(), merchant: "oneMedical", amount: 3500 });
    addTransaction({ date: day(8, 20), merchant: "barber", amount: random.cents(42, 50) });
    if (monthOffset % 2 === 0) addTransaction({ date: day(), merchant: "sephora", amount: random.cents(28, 65) });

    // One-offs
    if (monthOffset === 4) addTransaction({ date: day(), merchant: "udemy", amount: 1999, tags: ["taxDeductible"], notes: "Figma masterclass" });
    if (monthOffset === 1) addTransaction({ date: day(), merchant: "etsy", amount: 5400, notes: "Birthday gift for Sam" });
    if (monthOffset === 3) addTransaction({ date: day(), merchant: "goFundMe", amount: 5000 });
    if (monthOffset === 2) addTransaction({ date: day(), merchant: "lateFee", amount: 2900, source: "checking", notes: "Forgot autopay" });
    if (random.chance(0.4)) addTransaction({ date: day(), merchant: "atmFee", amount: 350, source: "checking" });

    // Trip to Denver three months ago — a travel outlier Budget Coach should detect.
    if (monthOffset === 3) {
      const tripStart = localNoon(year, month, 10);
      addTransaction({ date: addDays(tripStart, -21), merchant: "delta", amount: 42860, tags: ["vacation"], notes: "AUS → DEN round trip" });
      addTransaction({ date: tripStart, merchant: "marriott", amount: 71240, tags: ["vacation"] });
      addTransaction({ date: addDays(tripStart, 1), merchant: "airbnb", amount: 38800, tags: ["vacation"] });
      addTransaction({ date: addDays(tripStart, 2), merchant: "torchys", amount: 6420, tags: ["vacation"] });
    }

    // Income extras
    addTransaction({ date: localNoon(year, month, Math.min(28, lastDay)), merchant: "interest", amount: random.cents(3, 9) });
    if (monthOffset === 5 || monthOffset === 3 || monthOffset === 1) {
      addTransaction({
        date: day(10, 25),
        merchant: "upwork",
        amount: monthOffset === 3 ? 120000 : random.cents(450, 700),
        categorization: { source: "rule", confidence: 1 },
        tags: ["work"],
      });
    }
    if (monthOffset === 1) addTransaction({ date: day(15, 28), merchant: "amazonRefund", amount: 3499 });

    // Credit card autopay from checking (excluded from totals via rule).
    if (!isCurrentMonth || lastDay >= 25) {
      sequence += 1;
      const payDate = localNoon(year, month, 25);
      const id = `demo-tx-${toIsoDate(payDate).replaceAll("-", "")}-${String(sequence).padStart(4, "0")}`;
      put(`${USER_PATH}/transactions/${id}`, {
        type: "expense",
        name: "Chase Card Payment",
        amount: random.cents(1400, 2100),
        currency: "USD",
        date: ts(payDate),
        categoryId: null,
        categoryName: null,
        categoryColor: null,
        tagIds: [],
        notes: "Excluded automatically by the \"Hide credit card payments\" rule",
        excluded: true,
        rawDescription: "CHASE CREDIT CRD AUTOPAY PPD",
        cleanedMerchant: "Chase Card Payment",
        categorizationConfidence: 1,
        categorizationSource: "rule",
        categorizationTier: "green",
        importSourceId: DEMO_IMPORT_SOURCES.checking.id,
        importSourceName: DEMO_IMPORT_SOURCES.checking.name,
        createdAt: ts(payDate),
        updatedAt: ts(payDate),
      });
    }

    // Monthly income target used by budgeting.
    put(`${USER_PATH}/monthlyIncome/${toMonthKey(monthStart)}`, {
      amount: 574000,
      currency: "USD",
      notes: "Take-home pay (2 paychecks)",
      createdAt: ts(monthStart),
      updatedAt: ts(monthStart),
    });
  }

  // A few recent transactions left uncategorized so there is something to review.
  addTransaction({ date: addDays(today, -1), merchant: "amazon", amount: 4318, uncategorized: true });
  addTransaction({ date: addDays(today, -3), merchant: "target", amount: 2299, uncategorized: true });

  // --- Recurring schedules (occurrences generated like syncRecurringTransactions) ---
  const recurringSchedules: Array<{
    id: string;
    merchant: DemoMerchantKey;
    amount: number;
    frequency: RecurringFrequency;
    dayOfMonth?: number;
    source: SourceKey;
    notes?: string;
    pausedMonthsAgo?: number;
  }> = [
    { id: "demo-recurring-payroll", merchant: "payroll", amount: 287000, frequency: "biweekly", source: "checking" },
    { id: "demo-recurring-rent", merchant: "rent", amount: 185000, frequency: "monthly", dayOfMonth: 1, source: "checking", notes: "1BR at Maple Street" },
    { id: "demo-recurring-vanguard", merchant: "vanguard", amount: 50000, frequency: "monthly", dayOfMonth: 2, source: "checking", notes: "Roth IRA contribution" },
    { id: "demo-recurring-equinox", merchant: "equinox", amount: 18500, frequency: "monthly", dayOfMonth: 3, source: "chase" },
    { id: "demo-recurring-geico", merchant: "geico", amount: 12840, frequency: "monthly", dayOfMonth: 5, source: "chase" },
    { id: "demo-recurring-netflix", merchant: "netflix", amount: 1549, frequency: "monthly", dayOfMonth: 8, source: "chase" },
    { id: "demo-recurring-hulu", merchant: "hulu", amount: 1799, frequency: "monthly", dayOfMonth: 9, source: "chase", pausedMonthsAgo: 2, notes: "Paused — watching on Netflix instead" },
    { id: "demo-recurring-fiber", merchant: "googleFiber", amount: 7000, frequency: "monthly", dayOfMonth: 11, source: "checking" },
    { id: "demo-recurring-spotify", merchant: "spotify", amount: 1199, frequency: "monthly", dayOfMonth: 15, source: "chase" },
    { id: "demo-recurring-ally", merchant: "allySavings", amount: 40000, frequency: "monthly", dayOfMonth: 16, source: "checking", notes: "Emergency fund" },
    { id: "demo-recurring-nelnet", merchant: "nelnet", amount: 32000, frequency: "monthly", dayOfMonth: 18, source: "checking" },
    { id: "demo-recurring-verizon", merchant: "verizon", amount: 8500, frequency: "monthly", dayOfMonth: 20, source: "chase" },
    { id: "demo-recurring-icloud", merchant: "icloud", amount: 299, frequency: "monthly", dayOfMonth: 22, source: "chase" },
  ];

  const historyStartUtc = normalizeDateOnly(historyStart);
  // First Friday on/after the history start for biweekly payroll.
  const firstFriday = new Date(historyStartUtc.getTime());
  while (firstFriday.getUTCDay() !== 5) firstFriday.setUTCDate(firstFriday.getUTCDate() + 1);

  for (const schedule of recurringSchedules) {
    const merchant = DEMO_MERCHANTS[schedule.merchant];
    const type = merchant.type ?? "expense";
    const category = demoCategory(merchant.category);
    const source = DEMO_IMPORT_SOURCES[schedule.source];
    const startDate = getRecurringAnchorDate(
      schedule.frequency,
      schedule.frequency === "biweekly" ? firstFriday : historyStartUtc,
      schedule.dayOfMonth
    );
    const isActive = schedule.pausedMonthsAgo === undefined;
    const asOf = isActive
      ? now
      : new Date(now.getFullYear(), now.getMonth() - (schedule.pausedMonthsAgo ?? 0), 1);
    const scheduleLike = {
      frequency: schedule.frequency,
      startDate,
      dayOfMonth: schedule.frequency === "monthly" ? startDate.getUTCDate() : null,
      lastGeneratedDate: null,
    };
    const dueDates = getDueOccurrenceDates(scheduleLike, asOf);
    const lastGenerated = dueDates.length > 0 ? dueDates[dueDates.length - 1] : null;

    for (const occurrenceDate of dueDates) {
      const occurrenceKey = formatOccurrenceKey(occurrenceDate);
      addTransaction({
        id: `recurring_${schedule.id}_${occurrenceKey}`,
        date: occurrenceDate,
        merchant: schedule.merchant,
        amount: schedule.amount,
        source: schedule.source,
        categorization: { source: "memory", confidence: 0.99 },
        extra: {
          notes: schedule.notes ?? null,
          recurringTransactionId: schedule.id,
          recurringOccurrenceKey: occurrenceKey,
          recurringOccurrenceDate: ts(occurrenceDate),
        },
      });
    }

    put(`${USER_PATH}/recurringTransactions/${schedule.id}`, {
      name: merchant.cleanedName,
      type,
      amount: schedule.amount,
      currency: "USD",
      frequency: schedule.frequency,
      startDate: ts(startDate),
      dayOfMonth: scheduleLike.dayOfMonth,
      categoryId: category.id,
      categoryName: category.name,
      categoryColor: category.color,
      notes: schedule.notes ?? null,
      isActive,
      lastGeneratedDate: lastGenerated ? ts(lastGenerated) : null,
      nextOccurrenceDate: ts(
        getNextOccurrenceDate(
          { ...scheduleLike, lastGeneratedDate: lastGenerated },
          isActive ? now : undefined
        )
      ),
      createdAt: ts(accountCreatedAt),
      updatedAt: ts(isActive ? accountCreatedAt : asOf),
      importSourceId: source.id,
    });
  }

  // --- Merchant memory (what the AI pipeline has "learned") ------------------
  Object.entries(DEMO_MERCHANTS).forEach(([key, merchant]) => {
    const category = demoCategory(merchant.category);
    put(`${USER_PATH}/merchantMappings/demo-mapping-${key}`, {
      rawPattern: normalizePattern(merchant.rawDescriptions[0]),
      cleanedName: merchant.cleanedName,
      category: category.id,
      subcategory: null,
      confidence: 0.96,
      source: "memory",
      useCount: 6 + (key.length % 9),
      lastUsed: ts(addDays(today, -((key.length % 12) + 1))),
      createdAt: ts(addDays(accountCreatedAt, 2)),
      updatedAt: ts(addDays(today, -((key.length % 12) + 1))),
    });
  });

  // --- Incoming messages awaiting review ------------------------------------
  const incoming = buildIncomingMessages(today);
  incoming.forEach((message) => put(`${USER_PATH}/incomingMessages/${message.id}`, message.data));

  // --- Onboarding survey (pre-filled so visitors can click straight through) --
  put(`${USER_PATH}/onboarding/survey`, {
    ...buildDemoOnboardingSurvey(today),
    createdAt: ts(today),
    updatedAt: ts(today),
  });

  // --- A sample AI chat -------------------------------------------------------
  const chatCreatedAt = addDays(today, -2);
  const question = "Where did most of my money go last month?";
  put(`${USER_PATH}/chats/demo-chat-1`, {
    title: "Last month's spending",
    createdAt: ts(chatCreatedAt),
    updatedAt: ts(addDays(chatCreatedAt, 0)),
  });
  put(`${USER_PATH}/chats/demo-chat-1/messages/demo-msg-1`, {
    role: "user",
    content: question,
    createdAt: ts(chatCreatedAt),
  });
  put(`${USER_PATH}/chats/demo-chat-1/messages/demo-msg-2`, {
    role: "assistant",
    content: buildDemoChatReply(question, ledger, today),
    createdAt: ts(new Date(chatCreatedAt.getTime() + 4000)),
  });

  store.notify({ collectionPaths });

  return {
    transactionCount: store.listCollection(`${USER_PATH}/transactions`).length,
    recurringCount: recurringSchedules.length,
    incomingCount: incoming.length,
  };
}

function normalizePattern(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/[^a-z0-9* ]/g, "")
    .trim();
}

// ---------------------------------------------------------------------------
// Incoming messages (SMS / email alerts) waiting in the review queue
// ---------------------------------------------------------------------------

export interface DemoIncomingReviewPayload {
  dateOnlyIso: string | null;
  parseStatus: "parsed" | "partial" | "unparsed";
  fieldConfidence: { date: number | null; merchant: number | null; amount: number | null; entryType: number | null };
  rawDescription: string;
  cleanedMerchant: string;
  amount: number;
  type: "income" | "expense";
  categoryId: string | null;
  categorizationConfidence: number;
  categorizationTier: "green" | "yellow" | "red";
  categorizationSource: "memory" | "ai" | "fallback";
  importSourceId: string | null;
}

function buildIncomingMessages(today: Date): Array<{ id: string; data: DocumentData }> {
  const receivedAt = (daysAgo: number, hour: number) => {
    const date = addDays(today, -daysAgo);
    date.setHours(hour, 12, 0, 0);
    return date;
  };
  const shortDate = (date: Date) => `${date.getMonth() + 1}/${date.getDate()}`;

  const items: Array<{ id: string; message: string; received: Date; review: DemoIncomingReviewPayload }> = [];

  const coffeeDate = addDays(today, -1);
  items.push({
    id: "demo-incoming-1",
    message: `Chase: You made a $23.45 transaction with BLUE BOTTLE COFFEE on ${shortDate(coffeeDate)}.`,
    received: receivedAt(1, 8),
    review: {
      dateOnlyIso: toIsoDate(coffeeDate),
      parseStatus: "parsed",
      fieldConfidence: { date: 0.98, merchant: 0.94, amount: 0.99, entryType: 0.97 },
      rawDescription: "BLUE BOTTLE COFFEE",
      cleanedMerchant: "Blue Bottle Coffee",
      amount: 2345,
      type: "expense",
      categoryId: demoCategory("Dining Out").id,
      categorizationConfidence: 0.86,
      categorizationTier: "green",
      categorizationSource: "ai",
      importSourceId: DEMO_IMPORT_SOURCES.chase.id,
    },
  });

  const groceryDate = addDays(today, -1);
  items.push({
    id: "demo-incoming-2",
    message: `Wells Fargo: Card purchase of $64.12 at H-E-B #612 AUSTIN TX on ${shortDate(groceryDate)}.`,
    received: receivedAt(1, 18),
    review: {
      dateOnlyIso: toIsoDate(groceryDate),
      parseStatus: "parsed",
      fieldConfidence: { date: 0.97, merchant: 0.99, amount: 0.99, entryType: 0.96 },
      rawDescription: "H-E-B #612 AUSTIN TX",
      cleanedMerchant: "H-E-B",
      amount: 6412,
      type: "expense",
      categoryId: demoCategory("Groceries").id,
      categorizationConfidence: 0.97,
      categorizationTier: "green",
      categorizationSource: "memory",
      importSourceId: DEMO_IMPORT_SOURCES.checking.id,
    },
  });

  const bikeDate = addDays(today, -2);
  items.push({
    id: "demo-incoming-3",
    message: `Chase: A charge of $148.00 at SQ *ZILKER BIKE SHOP was authorized on ${shortDate(bikeDate)}.`,
    received: receivedAt(2, 13),
    review: {
      dateOnlyIso: toIsoDate(bikeDate),
      parseStatus: "parsed",
      fieldConfidence: { date: 0.95, merchant: 0.81, amount: 0.99, entryType: 0.9 },
      rawDescription: "SQ *ZILKER BIKE SHOP",
      cleanedMerchant: "Zilker Bike Shop",
      amount: 14800,
      type: "expense",
      categoryId: demoCategory("Shopping").id,
      categorizationConfidence: 0.61,
      categorizationTier: "yellow",
      categorizationSource: "ai",
      importSourceId: DEMO_IMPORT_SOURCES.chase.id,
    },
  });

  items.push({
    id: "demo-incoming-4",
    message: `Venmo: You paid Jordan Lee $40.00 for "pizza night 🍕".`,
    received: receivedAt(3, 21),
    review: {
      dateOnlyIso: toIsoDate(addDays(today, -3)),
      parseStatus: "partial",
      fieldConfidence: { date: 0.55, merchant: 0.62, amount: 0.99, entryType: 0.88 },
      rawDescription: "VENMO PAYMENT JORDAN LEE",
      cleanedMerchant: "Jordan Lee (Venmo)",
      amount: 4000,
      type: "expense",
      categoryId: null,
      categorizationConfidence: 0.28,
      categorizationTier: "red",
      categorizationSource: "fallback",
      importSourceId: null,
    },
  });

  const depositDate = addDays(today, -2);
  items.push({
    id: "demo-incoming-5",
    message: `Wells Fargo: Direct deposit of $320.00 from UPWORK ESCROW INC posted ${shortDate(depositDate)}.`,
    received: receivedAt(2, 7),
    review: {
      dateOnlyIso: toIsoDate(depositDate),
      parseStatus: "parsed",
      fieldConfidence: { date: 0.96, merchant: 0.93, amount: 0.99, entryType: 0.98 },
      rawDescription: "UPWORK ESCROW INC PAYMENT",
      cleanedMerchant: "Upwork",
      amount: 32000,
      type: "income",
      categoryId: demoCategory("Freelance").id,
      categorizationConfidence: 1,
      categorizationTier: "green",
      categorizationSource: "memory",
      importSourceId: DEMO_IMPORT_SOURCES.checking.id,
    },
  });

  return items.map((item) => ({
    id: item.id,
    data: {
      status: "awaiting_review",
      channel: "sms",
      message: item.message,
      receivedAt: ts(item.received),
      createdAt: ts(item.received),
      updatedAt: ts(item.received),
      demoReview: item.review,
    },
  }));
}

// ---------------------------------------------------------------------------
// Onboarding survey answers for the persona
// ---------------------------------------------------------------------------

export function buildDemoOnboardingSurvey(today: Date): OnboardingSurveyData {
  const inMonths = (months: number) =>
    toIsoDate(new Date(today.getFullYear(), today.getMonth() + months, 1, 12));

  return {
    version: 1,
    currentStep: 0,
    currency: "USD",
    aboutYou: { age: 29, location: "TX", employmentStatus: "full-time", householdSize: "just-me" },
    income: {
      monthlyTakeHomeCents: 574000,
      consistency: "consistent",
      additionalSources: [{ id: "demo-income-freelance", label: "Freelance design (Upwork)", monthlyAmountCents: 40000 }],
    },
    fixedExpenses: {
      rentMortgageCents: 185000,
      utilitiesCents: 19000,
      insuranceCents: 12840,
      loanPaymentsCents: 32000,
      subscriptionsCents: 21700,
    },
    situation: {
      savingsRange: "10k-50k",
      debts: [{ type: "student-loan", amountCents: 1840000 }],
      currentlyInvests: true,
      monthlyInvestmentCents: 50000,
      emergencyFundStatus: "partial-1-3mo",
    },
    goals: [
      { id: "demo-goal-emergency", type: "emergency-fund", label: "Emergency Fund", targetAmountCents: 1800000, targetDate: inMonths(12), priority: 1 },
      { id: "demo-goal-vacation", type: "vacation", label: "Vacation", targetAmountCents: 350000, targetDate: inMonths(8), priority: 2 },
      { id: "demo-goal-home", type: "home-down-payment", label: "Home Down Payment", targetAmountCents: 6000000, targetDate: inMonths(48), priority: 3 },
    ],
    preferences: {
      spendingPreferenceRank: ["balanced", "save-aggressively", "pay-off-debt", "grow-investments", "live-comfortably"],
      untouchableCategories: ["Rent or mortgage", "Groceries"],
      riskTolerance: "moderate",
      handsOnLevel: "monthly-review",
    },
    generationStatus: "idle",
  };
}
