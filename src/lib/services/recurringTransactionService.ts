import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "@/lib/firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import { getCategory } from "@/lib/services/categoryService";
import {
  RecurringTransaction,
  RecurringTransactionFormData,
  RecurringTransactionType,
  RecurringTransactionUpdateData,
} from "@/lib/types/recurring";
import { Category } from "@/lib/types/category";
import {
  formatOccurrenceKey,
  getDueOccurrenceDates,
  getNextOccurrenceDate,
  getRecurringAnchorDate,
  normalizeDateOnly,
} from "@/lib/services/recurringTransactionMath";

function getRecurringTransactionsRef(userId: string) {
  return collection(getDb(), "users", userId, "recurringTransactions");
}

function getTransactionsRef(userId: string) {
  return collection(getDb(), "users", userId, "transactions");
}

function sortRecurringTransactions(items: RecurringTransaction[]): RecurringTransaction[] {
  return [...items].sort((left, right) => {
    const leftTime = left.nextOccurrenceDate?.toDate().getTime() ?? 0;
    const rightTime = right.nextOccurrenceDate?.toDate().getTime() ?? 0;

    return leftTime - rightTime;
  });
}

function normalizeName(name: string): string {
  return name.trim();
}

function convertAmountToCents(amount: number): number {
  return Math.max(0, Math.round(amount * 100));
}

function buildRecurringOccurrenceDocumentId(
  recurringTransactionId: string,
  occurrenceKey: string
): string {
  return `recurring_${recurringTransactionId}_${occurrenceKey}`;
}

async function resolveCategoryMetadata(
  userId: string,
  categoryId: string | null | undefined,
  type: RecurringTransactionType
): Promise<Pick<RecurringTransaction, "categoryId" | "categoryName" | "categoryColor">> {
  if (!categoryId) {
    return {
      categoryId: null,
      categoryName: null,
      categoryColor: null,
    };
  }

  const category = await getCategory(userId, categoryId);
  validateCategoryForType(category, type);

  return {
    categoryId: category.id,
    categoryName: category.name,
    categoryColor: category.color,
  };
}

function validateCategoryForType(
  category: Category | null,
  type: RecurringTransactionType
): asserts category is Category {
  if (!category) {
    throw new Error("Category not found.");
  }

  const expectedClassification = type === "income" ? "income" : "expense";

  if (category.classification !== expectedClassification) {
    throw new Error(
      `Category classification must match recurring transaction type (${expectedClassification}).`
    );
  }
}

function normalizeCreateInput(data: RecurringTransactionFormData): {
  name: string;
  amount: number;
  type: RecurringTransactionType;
  frequency: RecurringTransaction["frequency"];
  startDate: Date;
  dayOfMonth: number | null;
  notes: string | null;
  isActive: boolean;
  categoryId: string | null;
} {
  const name = normalizeName(data.name);

  if (!name) {
    throw new Error("Recurring transaction name is required.");
  }

  if (data.amount <= 0) {
    throw new Error("Recurring transaction amount must be greater than zero.");
  }

  const startDate = getRecurringAnchorDate(
    data.frequency,
    data.startDate,
    data.dayOfMonth
  );

  return {
    name,
    amount: convertAmountToCents(data.amount),
    type: data.type,
    frequency: data.frequency,
    startDate,
    dayOfMonth: data.frequency === "monthly" ? startDate.getUTCDate() : null,
    notes: data.notes?.trim() || null,
    isActive: data.isActive ?? true,
    categoryId: data.categoryId?.trim() || null,
  };
}

function normalizeUpdateInput(
  existing: RecurringTransaction,
  data: RecurringTransactionUpdateData
): {
  name: string;
  amount: number;
  type: RecurringTransactionType;
  frequency: RecurringTransaction["frequency"];
  startDate: Date;
  dayOfMonth: number | null;
  notes: string | null;
  isActive: boolean;
  categoryId: string | null;
} {
  const name =
    data.name !== undefined ? normalizeName(data.name) : existing.name;

  if (!name) {
    throw new Error("Recurring transaction name is required.");
  }

  const amount =
    data.amount !== undefined ? convertAmountToCents(data.amount) : existing.amount;

  if (amount <= 0) {
    throw new Error("Recurring transaction amount must be greater than zero.");
  }

  const frequency = data.frequency ?? existing.frequency;
  const baseStartDate =
    data.startDate !== undefined ? data.startDate : existing.startDate.toDate();
  const requestedDayOfMonth =
    data.dayOfMonth !== undefined ? data.dayOfMonth : existing.dayOfMonth ?? undefined;
  const startDate = getRecurringAnchorDate(
    frequency,
    baseStartDate,
    requestedDayOfMonth
  );

  return {
    name,
    amount,
    type: data.type ?? existing.type,
    frequency,
    startDate,
    dayOfMonth: frequency === "monthly" ? startDate.getUTCDate() : null,
    notes:
      data.notes !== undefined ? data.notes?.trim() || null : existing.notes || null,
    isActive: data.isActive ?? existing.isActive,
    categoryId:
      data.categoryId !== undefined
        ? data.categoryId?.trim() || null
        : existing.categoryId || null,
  };
}

export async function getRecurringTransactions(
  userId: string,
  options?: { activeOnly?: boolean }
): Promise<RecurringTransaction[]> {
  const recurringTransactionsRef = getRecurringTransactionsRef(userId);
  const snapshot = options?.activeOnly
    ? await getDocs(query(recurringTransactionsRef, where("isActive", "==", true)))
    : await getDocs(recurringTransactionsRef);

  return sortRecurringTransactions(
    snapshot.docs.map((snapshotDoc) => ({
      id: snapshotDoc.id,
      ...snapshotDoc.data(),
    })) as RecurringTransaction[]
  );
}

export async function getRecurringTransaction(
  userId: string,
  recurringTransactionId: string
): Promise<RecurringTransaction | null> {
  const recurringTransactionRef = doc(
    getDb(),
    "users",
    userId,
    "recurringTransactions",
    recurringTransactionId
  );
  const snapshot = await getDoc(recurringTransactionRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as RecurringTransaction;
}

export async function createRecurringTransaction(
  userId: string,
  data: RecurringTransactionFormData
): Promise<string> {
  const normalized = normalizeCreateInput(data);
  const categoryMetadata = await resolveCategoryMetadata(
    userId,
    normalized.categoryId,
    normalized.type
  );
  const nextOccurrenceDate = getNextOccurrenceDate({
    frequency: normalized.frequency,
    startDate: normalized.startDate,
    dayOfMonth: normalized.dayOfMonth,
    lastGeneratedDate: null,
  });

  const docRef = await addDoc(getRecurringTransactionsRef(userId), {
    name: normalized.name,
    type: normalized.type,
    amount: normalized.amount,
    currency: "USD",
    frequency: normalized.frequency,
    startDate: Timestamp.fromDate(normalized.startDate),
    dayOfMonth: normalized.dayOfMonth,
    categoryId: categoryMetadata.categoryId,
    categoryName: categoryMetadata.categoryName,
    categoryColor: categoryMetadata.categoryColor,
    notes: normalized.notes,
    isActive: normalized.isActive,
    lastGeneratedDate: null,
    nextOccurrenceDate: Timestamp.fromDate(nextOccurrenceDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateRecurringTransaction(
  userId: string,
  recurringTransactionId: string,
  data: RecurringTransactionUpdateData
): Promise<void> {
  const existing = await getRecurringTransaction(userId, recurringTransactionId);

  if (!existing) {
    throw new Error("Recurring transaction not found.");
  }

  const normalized = normalizeUpdateInput(existing, data);
  const categoryMetadata = await resolveCategoryMetadata(
    userId,
    normalized.categoryId,
    normalized.type
  );
  const nextOccurrenceDate = normalized.isActive
    ? getNextOccurrenceDate(
        {
          frequency: normalized.frequency,
          startDate: normalized.startDate,
          dayOfMonth: normalized.dayOfMonth,
          lastGeneratedDate: existing.lastGeneratedDate,
        },
        normalizeDateOnly(new Date())
      )
    : getNextOccurrenceDate({
        frequency: normalized.frequency,
        startDate: normalized.startDate,
        dayOfMonth: normalized.dayOfMonth,
        lastGeneratedDate: existing.lastGeneratedDate,
      });

  const recurringTransactionRef = doc(
    getDb(),
    "users",
    userId,
    "recurringTransactions",
    recurringTransactionId
  );

  await updateDoc(recurringTransactionRef, {
    name: normalized.name,
    type: normalized.type,
    amount: normalized.amount,
    frequency: normalized.frequency,
    startDate: Timestamp.fromDate(normalized.startDate),
    dayOfMonth: normalized.dayOfMonth,
    categoryId: categoryMetadata.categoryId,
    categoryName: categoryMetadata.categoryName,
    categoryColor: categoryMetadata.categoryColor,
    notes: normalized.notes,
    isActive: normalized.isActive,
    nextOccurrenceDate: Timestamp.fromDate(nextOccurrenceDate),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteRecurringTransaction(
  userId: string,
  recurringTransactionId: string
): Promise<void> {
  const recurringTransactionRef = doc(
    getDb(),
    "users",
    userId,
    "recurringTransactions",
    recurringTransactionId
  );

  await deleteDoc(recurringTransactionRef);
}

export async function pauseRecurringTransaction(
  userId: string,
  recurringTransactionId: string
): Promise<void> {
  await updateRecurringTransaction(userId, recurringTransactionId, {
    isActive: false,
  });
}

export async function resumeRecurringTransaction(
  userId: string,
  recurringTransactionId: string
): Promise<void> {
  await updateRecurringTransaction(userId, recurringTransactionId, {
    isActive: true,
  });
}

export async function syncRecurringTransactions(
  userId: string,
  asOfDate: Date = new Date()
): Promise<{ generatedCount: number; scheduleCount: number }> {
  const activeSchedules = await getRecurringTransactions(userId, { activeOnly: true });
  const normalizedAsOf = normalizeDateOnly(asOfDate);
  let generatedCount = 0;

  for (const schedule of activeSchedules) {
    const dueDates = getDueOccurrenceDates(schedule, normalizedAsOf);

    for (const occurrenceDate of dueDates) {
      const occurrenceKey = formatOccurrenceKey(occurrenceDate);
      const generatedTransactionId = buildRecurringOccurrenceDocumentId(
        schedule.id,
        occurrenceKey
      );
      const generatedTransactionRef = doc(
        getTransactionsRef(userId),
        generatedTransactionId
      );
      const existingGeneratedTransaction = await getDoc(generatedTransactionRef);

      if (!existingGeneratedTransaction.exists()) {
        await setDoc(generatedTransactionRef, {
          type: schedule.type,
          name: schedule.name,
          amount: schedule.amount,
          currency: schedule.currency,
          date: Timestamp.fromDate(occurrenceDate),
          categoryId: schedule.categoryId || null,
          categoryName: schedule.categoryName || null,
          categoryColor: schedule.categoryColor || null,
          tagIds: [],
          notes: schedule.notes || null,
          excluded: false,
          importSourceId: null,
          importSourceName: null,
          recurringTransactionId: schedule.id,
          recurringOccurrenceKey: occurrenceKey,
          recurringOccurrenceDate: Timestamp.fromDate(occurrenceDate),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        generatedCount += 1;
      }
    }

    if (dueDates.length > 0) {
      const lastGeneratedDate = dueDates[dueDates.length - 1];
      const recurringTransactionRef = doc(
        getDb(),
        "users",
        userId,
        "recurringTransactions",
        schedule.id
      );

      await updateDoc(recurringTransactionRef, {
        lastGeneratedDate: Timestamp.fromDate(lastGeneratedDate),
        nextOccurrenceDate: Timestamp.fromDate(
          getNextOccurrenceDate(
            {
              frequency: schedule.frequency,
              startDate: schedule.startDate,
              dayOfMonth: schedule.dayOfMonth,
              lastGeneratedDate: Timestamp.fromDate(lastGeneratedDate),
            },
            normalizedAsOf
          )
        ),
        updatedAt: serverTimestamp(),
      });
    }
  }

  return {
    generatedCount,
    scheduleCount: activeSchedules.length,
  };
}
