import "server-only";

import crypto from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { generateStructuredObject } from "@/lib/services/aiConfig";
import { prepareTransactionsForImportReview } from "@/lib/services/importPreparationService";
import {
  categorizeMerchantBatch,
  cleanupMerchantBatch,
  getConfidenceTier,
} from "@/lib/services/aiPipelineService";
import { getImportSourceServer } from "@/lib/services/server/importSourceServerService";
import { getRulesServer } from "@/lib/services/server/ruleServerService";
import { createBulkTransactionsServer } from "@/lib/services/server/transactionServerService";
import {
  IncomingFieldConfidence,
  IncomingMessageCommitTransactionInput,
  IncomingMessageParseResult,
  IncomingMessageProcessResponse,
  IncomingMessageReviewItem,
  IncomingMessageReviewResponse,
  IncomingMessageSettings,
  IncomingMessageSettingsResponse,
  IncomingMessageSummary,
  IncomingParseStatus,
  incomingMessageBatchParseSchema,
} from "@/lib/types/incomingMessage";
import { ParsedTransaction } from "@/lib/types/import";
import { validateParsedTransactionReview } from "@/lib/utils/parsedTransactionReview";

const TOKEN_COLLECTION = "incomingMessageTokens";
const MESSAGE_COLLECTION = "incomingMessages";
const PARSE_BATCH_CHUNK_SIZE = 20;
const PARSE_BATCH_CONCURRENCY = 2;
const PROCESS_BATCH_SIZE = 25;
const PROCESSING_STALE_MS = 10 * 60 * 1000;
const HIGH_CONFIDENCE_MERCHANT_THRESHOLD = 0.85;
const REVIEW_PENDING_STATUSES = ["awaiting_review", "failed_parse"] as const;

type IncomingMessageTokenStatus = "active" | "revoked";

type StoredIncomingMessage = {
  status: string;
  rawMessage: string;
  receivedAt?: Timestamp | null;
  processingStartedAt?: Timestamp | null;
  importSourceId?: string | null;
  importSourceName?: string | null;
  parseStatus?: IncomingParseStatus | null;
  fieldConfidence?: IncomingFieldConfidence | null;
  parseResult?: IncomingMessageParseResult | null;
  dateOnlyIso?: string | null;
  reviewDraft?: StoredIncomingReviewDraft | null;
  importedTransactionId?: string | null;
};

type IncomingMessageCommitCandidate = {
  incomingMessageId: string;
  importSourceId: string | null;
  importSourceName: string | null;
  transaction: ParsedTransaction;
};

type StoredIncomingReviewDraft = {
  id: string;
  name: string;
  rawDescription?: string;
  cleanedMerchant?: string;
  amount: number;
  type: "income" | "expense";
  categoryId?: string;
  aiSuggestedCategoryId?: string;
  categorizationConfidence?: number;
  categorizationTier?: "green" | "yellow" | "red";
  categorizationSource?:
    | "memory"
    | "ai"
    | "rule"
    | "default"
    | "manual"
    | "fallback"
    | "user"
    | "user_override";
  tagIds?: string[];
  notes?: string;
  selected: boolean;
  ruleApplied?: boolean;
  merchantDecision?: ParsedTransaction["merchantDecision"];
  categoryDecision?: ParsedTransaction["categoryDecision"];
  reviewIssues?: ParsedTransaction["reviewIssues"];
};

export type ClaimedIncomingMessage = {
  id: string;
  rawMessage: string;
  receivedAt: Timestamp | null;
  importSourceId: string | null;
  importSourceName: string | null;
};

export type ParseBatchInput = {
  id: string;
  rawMessage: string;
  receivedAt: Timestamp | null;
};

function getUserDocRef(userId: string) {
  return adminDb().collection("users").doc(userId);
}

function getIncomingMessagesCollection(userId: string) {
  return getUserDocRef(userId).collection(MESSAGE_COLLECTION);
}

function getTokenRef(tokenHash: string) {
  return adminDb().collection(TOKEN_COLLECTION).doc(tokenHash);
}

function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function formatTimestamp(timestamp: Timestamp | null | undefined): string | null {
  return timestamp ? timestamp.toDate().toISOString() : null;
}

function getIncomingSettings(
  userData: FirebaseFirestore.DocumentData | undefined
): IncomingMessageSettings {
  const settings = (userData?.incomingMessageSettings || {}) as Partial<IncomingMessageSettings>;

  return {
    defaultImportSourceId: settings.defaultImportSourceId ?? null,
    autoImportReady: settings.autoImportReady ?? false,
    activeTokenHash: settings.activeTokenHash ?? null,
    tokenCreatedAt: settings.tokenCreatedAt ?? null,
    tokenLastUsedAt: settings.tokenLastUsedAt ?? null,
  };
}

function createIncomingSettingsResponse(settings: IncomingMessageSettings): IncomingMessageSettingsResponse {
  return {
    defaultImportSourceId: settings.defaultImportSourceId ?? null,
    autoImportReady: settings.autoImportReady ?? false,
    hasActiveToken: Boolean(settings.activeTokenHash),
    tokenCreatedAtIso: formatTimestamp(settings.tokenCreatedAt ?? null),
    tokenLastUsedAtIso: formatTimestamp(settings.tokenLastUsedAt ?? null),
  };
}

function hashIncomingToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createIncomingToken(): string {
  return `sfim_${crypto.randomBytes(24).toString("base64url")}`;
}

function createFallbackParseResult(id: string, note: string): IncomingMessageParseResult {
  return {
    id,
    status: "unparsed",
    extracted: {
      dateIso: null,
      merchant: null,
      amountText: null,
      entryType: null,
    },
    fieldConfidence: {
      date: null,
      merchant: null,
      amount: null,
      entryType: null,
    },
    missingFields: ["date", "merchant", "amount", "entryType"],
    notes: [note],
  };
}

function buildParsePrompt(items: ParseBatchInput[], timezone: string): string {
  return `Extract one financial transaction from each message.
Return JSON only in the requested schema.

User timezone: ${timezone}

Rules:
- Return exactly one result for each input id.
- Normalize relative dates like "today" or "yesterday" using the timezone above and the provided receivedAt timestamp.
- dateIso must be YYYY-MM-DD when known, otherwise null.
- amountText must be a positive decimal string with up to 2 decimals, or null if unknown.
- entryType must be "debit" for expenses or "credit" for incoming money, or null if unknown.
- merchant should be the visible merchant/payee name, not memo noise or card details.
- If merchant identity is ambiguous from message abbreviations, use Google Search grounding to infer the canonical merchant/payee name.
- If a field is ambiguous, leave it null and add it to missingFields.
- notes should be short caveats only when helpful.

Messages:
${items
  .map(
    (item) =>
      `- id=${item.id} receivedAt=${item.receivedAt?.toDate().toISOString() ?? "unknown"} message="${item.rawMessage
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 500)}"`
  )
  .join("\n")}`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) {
    return [];
  }

  const safeConcurrency = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  await Promise.all(
    Array.from({ length: safeConcurrency }, async () => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= items.length) {
          return;
        }

        results[currentIndex] = await worker(items[currentIndex], currentIndex);
      }
    })
  );

  return results;
}

export async function parseIncomingMessageBatchWithGemini(
  items: ParseBatchInput[],
  timezone: string
): Promise<Record<string, IncomingMessageParseResult>> {
  if (items.length === 0) {
    return {};
  }

  const chunks: ParseBatchInput[][] = [];
  for (let index = 0; index < items.length; index += PARSE_BATCH_CHUNK_SIZE) {
    chunks.push(items.slice(index, index + PARSE_BATCH_CHUNK_SIZE));
  }

  const chunkResults = await mapWithConcurrency(chunks, PARSE_BATCH_CONCURRENCY, async (chunk) => {
    const buildChunkResult = (parsed: { results: IncomingMessageParseResult[] }) => {
      const byId = new Map(parsed.results.map((result) => [result.id, result]));
      return chunk.reduce<Record<string, IncomingMessageParseResult>>((acc, item) => {
        acc[item.id] = byId.get(item.id) || createFallbackParseResult(item.id, "Model omitted this item.");
        return acc;
      }, {});
    };
    const prompt = buildParsePrompt(chunk, timezone);

    try {
      const parsed = await generateStructuredObject({
        prompt,
        schema: incomingMessageBatchParseSchema,
        useGoogleSearchGrounding: true,
      });

      return buildChunkResult(parsed);
    } catch (groundedError) {
      console.warn("Incoming message grounded parse failed; retrying without search grounding", groundedError);
      try {
        const parsed = await generateStructuredObject({
          prompt,
          schema: incomingMessageBatchParseSchema,
          useGoogleSearchGrounding: false,
        });

        return buildChunkResult(parsed);
      } catch (error) {
        console.error("Incoming message parse batch failed", error);
      }

      return chunk.reduce<Record<string, IncomingMessageParseResult>>((acc, item) => {
        acc[item.id] = createFallbackParseResult(item.id, "Model could not parse this message.");
        return acc;
      }, {});
    }
  });

  return chunkResults.reduce<Record<string, IncomingMessageParseResult>>(
    (acc, chunkResult) => Object.assign(acc, chunkResult),
    {}
  );
}

function dateOnlyIsoToDate(dateOnlyIso: string | null): Date {
  if (!dateOnlyIso) {
    return new Date(NaN);
  }

  return new Date(`${dateOnlyIso}T12:00:00.000Z`);
}

function buildReviewIssues(
  rawMessage: string,
  parseResult: IncomingMessageParseResult,
  transaction: ParsedTransaction
): NonNullable<ParsedTransaction["reviewIssues"]> {
  const issues = validateParsedTransactionReview(transaction);

  for (const field of parseResult.missingFields) {
    issues.push({
      field: field === "entryType" ? "type" : field,
      message:
        field === "entryType"
          ? "Credit or debit direction needs review."
          : `${field[0].toUpperCase()}${field.slice(1)} could not be parsed confidently.`,
      severity: "error",
    });
  }

  if (parseResult.status === "unparsed") {
    issues.push({
      field: "notes",
      message: "Gemini could not confidently parse this message. Review all fields before import.",
      severity: "warning",
    });
  }

  for (const note of parseResult.notes) {
    issues.push({
      field: "notes",
      message: note,
      severity: "warning",
    });
  }

  if (!transaction.cleanedMerchant && !transaction.name) {
    issues.push({
      field: "merchant",
      message: `Raw message: ${rawMessage.slice(0, 120)}`,
      severity: "warning",
    });
  }

  return dedupeReviewIssues(issues);
}

function dedupeReviewIssues(
  issues: ParsedTransaction["reviewIssues"]
): NonNullable<ParsedTransaction["reviewIssues"]> {
  const seen = new Set<string>();
  const deduped = (issues || []).filter((issue) => {
    const key = `${issue.field}:${issue.message}:${issue.severity}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  return deduped;
}

export function createIncomingSeedTransaction(
  item: ClaimedIncomingMessage,
  parseResult: IncomingMessageParseResult
): ParsedTransaction {
  const merchant = parseResult.extracted.merchant?.trim() || "";
  const amountCents = parseResult.extracted.amountText
    ? Math.round(Number(parseResult.extracted.amountText) * 100)
    : 0;
  const type = parseResult.extracted.entryType === "credit" ? "income" : "expense";
  const signedAmount = type === "income" ? -Math.abs(amountCents) : Math.abs(amountCents);
  const merchantConfidence = parseResult.fieldConfidence.merchant ?? 0;
  const merchantTier = getConfidenceTier(merchantConfidence);
  const transaction: ParsedTransaction = {
    id: item.id,
    date: dateOnlyIsoToDate(parseResult.extracted.dateIso),
    name: merchant,
    rawDescription: item.rawMessage,
    cleanedMerchant: merchant,
    amount: signedAmount,
    type,
    selected: true,
    merchantDecision: merchant
      ? {
          rawDescription: item.rawMessage,
          suggestedCleanedMerchant: merchant,
          finalCleanedMerchant: merchant,
          suggestedSource: "ai",
          finalSource: "ai",
          suggestedConfidence: merchantConfidence,
          finalConfidence: merchantConfidence,
          suggestedTier: merchantTier,
          finalTier: merchantTier,
        }
      : undefined,
  };

  const reviewIssues = buildReviewIssues(item.rawMessage, parseResult, transaction);
  return {
    ...transaction,
    selected: !reviewIssues.some((issue) => issue.severity === "error"),
    reviewIssues,
  };
}

function shouldSkipMerchantCleanup(transaction: ParsedTransaction): boolean {
  return (
    Boolean(transaction.cleanedMerchant?.trim()) &&
    (transaction.merchantDecision?.finalConfidence ?? 0) >= HIGH_CONFIDENCE_MERCHANT_THRESHOLD
  );
}

function serializeReviewDraft(transaction: ParsedTransaction): StoredIncomingReviewDraft {
  return sanitizeForFirestore({
    id: transaction.id,
    name: transaction.name,
    rawDescription: transaction.rawDescription,
    cleanedMerchant: transaction.cleanedMerchant,
    amount: transaction.amount,
    type: transaction.type,
    categoryId: transaction.categoryId,
    aiSuggestedCategoryId: transaction.aiSuggestedCategoryId,
    categorizationConfidence: transaction.categorizationConfidence,
    categorizationTier: transaction.categorizationTier,
    categorizationSource: transaction.categorizationSource,
    tagIds: transaction.tagIds || [],
    notes: transaction.notes,
    selected: transaction.selected,
    ruleApplied: transaction.ruleApplied,
    merchantDecision: transaction.merchantDecision,
    categoryDecision: transaction.categoryDecision,
    reviewIssues: transaction.reviewIssues || [],
  });
}

function deserializeReviewItem(
  messageId: string,
  data: StoredIncomingMessage
): IncomingMessageReviewItem | null {
  const reviewDraft = data.reviewDraft;
  if (!reviewDraft) {
    return null;
  }

  return {
    id: reviewDraft.id,
    date: dateOnlyIsoToDate(data.dateOnlyIso ?? null),
    name: reviewDraft.name,
    rawDescription: reviewDraft.rawDescription,
    cleanedMerchant: reviewDraft.cleanedMerchant,
    amount: reviewDraft.amount,
    type: reviewDraft.type,
    categoryId: reviewDraft.categoryId,
    aiSuggestedCategoryId: reviewDraft.aiSuggestedCategoryId,
    categorizationConfidence: reviewDraft.categorizationConfidence,
    categorizationTier: reviewDraft.categorizationTier,
    categorizationSource: reviewDraft.categorizationSource,
    tagIds: reviewDraft.tagIds || [],
    notes: reviewDraft.notes,
    selected: reviewDraft.selected,
    ruleApplied: reviewDraft.ruleApplied,
    merchantDecision: reviewDraft.merchantDecision,
    categoryDecision: reviewDraft.categoryDecision,
    reviewIssues: reviewDraft.reviewIssues || [],
    incomingMessageId: messageId,
    receivedAtIso: formatTimestamp(data.receivedAt ?? null),
    dateOnlyIso: data.dateOnlyIso ?? null,
    parseStatus: data.parseStatus ?? "unparsed",
    fieldConfidence: data.fieldConfidence || {
      date: null,
      merchant: null,
      amount: null,
      entryType: null,
    },
    importSourceId: data.importSourceId ?? null,
    importSourceName: data.importSourceName ?? null,
  };
}

async function getStatusCount(userId: string, status: string): Promise<number> {
  const snapshot = await getIncomingMessagesCollection(userId).where("status", "==", status).get();
  return snapshot.size;
}

function isReviewPendingStatus(status: string | null | undefined): boolean {
  return REVIEW_PENDING_STATUSES.includes(status as (typeof REVIEW_PENDING_STATUSES)[number]);
}

export async function getIncomingMessageSummaryServer(
  userId: string
): Promise<IncomingMessageSummary> {
  const [queued, processing, awaitingReview, failedParse] = await Promise.all([
    getStatusCount(userId, "queued"),
    getStatusCount(userId, "processing"),
    getStatusCount(userId, "awaiting_review"),
    getStatusCount(userId, "failed_parse"),
  ]);

  return {
    queued,
    processing,
    awaitingReview: awaitingReview + failedParse,
  };
}

async function maybeRequeueStaleProcessingMessages(userId: string): Promise<void> {
  const snapshot = await getIncomingMessagesCollection(userId)
    .where("status", "==", "processing")
    .limit(PROCESS_BATCH_SIZE)
    .get();

  if (snapshot.empty) {
    return;
  }

  const staleBefore = Date.now() - PROCESSING_STALE_MS;
  const batch = adminDb().batch();
  let hasUpdates = false;

  for (const messageDoc of snapshot.docs) {
    const data = messageDoc.data() as StoredIncomingMessage;
    const startedAt = data.processingStartedAt?.toDate().getTime() ?? 0;
    if (startedAt > 0 && startedAt < staleBefore) {
      hasUpdates = true;
      batch.update(messageDoc.ref, {
        status: "queued",
        processingStartedAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  if (hasUpdates) {
    await batch.commit();
  }
}

async function claimQueuedIncomingMessages(userId: string): Promise<ClaimedIncomingMessage[]> {
  const snapshot = await getIncomingMessagesCollection(userId)
    .where("status", "==", "queued")
    .limit(PROCESS_BATCH_SIZE)
    .get();

  if (snapshot.empty) {
    return [];
  }

  const claimed = await Promise.all(
    snapshot.docs.map(async (messageDoc) => {
      const didClaim = await adminDb().runTransaction(async (transaction) => {
        const freshSnapshot = await transaction.get(messageDoc.ref);
        const freshData = freshSnapshot.data() as StoredIncomingMessage | undefined;
        if (!freshSnapshot.exists || freshData?.status !== "queued") {
          return null;
        }

        transaction.update(messageDoc.ref, {
          status: "processing",
          processingStartedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        return {
          id: freshSnapshot.id,
          rawMessage: freshData.rawMessage,
          receivedAt: freshData.receivedAt ?? null,
          importSourceId: freshData.importSourceId ?? null,
          importSourceName: freshData.importSourceName ?? null,
        } satisfies ClaimedIncomingMessage;
      });

      return didClaim;
    })
  );

  return claimed.filter((item): item is ClaimedIncomingMessage => Boolean(item));
}

function toIncomingReviewResponse(
  items: IncomingMessageReviewItem[],
  summary: IncomingMessageSummary
): IncomingMessageReviewResponse {
  return {
    items: items.map((item) => ({
      incomingMessageId: item.incomingMessageId,
      receivedAtIso: item.receivedAtIso,
      dateOnlyIso: item.dateOnlyIso,
      parseStatus: item.parseStatus,
      fieldConfidence: item.fieldConfidence,
      importSourceId: item.importSourceId,
      importSourceName: item.importSourceName,
      transaction: {
        id: item.id,
        name: item.name,
        rawDescription: item.rawDescription,
        cleanedMerchant: item.cleanedMerchant,
        amount: item.amount,
        type: item.type,
        categoryId: item.categoryId,
        aiSuggestedCategoryId: item.aiSuggestedCategoryId,
        categorizationConfidence: item.categorizationConfidence,
        categorizationTier: item.categorizationTier,
        categorizationSource: item.categorizationSource,
        tagIds: item.tagIds || [],
        notes: item.notes,
        selected: item.selected,
        ruleApplied: item.ruleApplied,
        merchantDecision: item.merchantDecision,
        categoryDecision: item.categoryDecision,
        reviewIssues: item.reviewIssues || [],
      },
    })),
    summary,
  };
}

export async function getIncomingMessageSettingsServer(
  userId: string
): Promise<IncomingMessageSettingsResponse> {
  const snapshot = await getUserDocRef(userId).get();
  return createIncomingSettingsResponse(getIncomingSettings(snapshot.data()));
}

export async function updateIncomingMessageSettingsServer(
  userId: string,
  settings: Pick<IncomingMessageSettings, "defaultImportSourceId" | "autoImportReady">
): Promise<IncomingMessageSettingsResponse> {
  if (settings.defaultImportSourceId) {
    const importSource = await getImportSourceServer(userId, settings.defaultImportSourceId);
    if (!importSource) {
      throw new Error("Selected import source was not found.");
    }
  }

  await getUserDocRef(userId).set(
    {
      incomingMessageSettings: {
        defaultImportSourceId: settings.defaultImportSourceId,
        autoImportReady: settings.autoImportReady,
        updatedAt: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return getIncomingMessageSettingsServer(userId);
}

export async function generateIncomingMessageTokenServer(
  userId: string
): Promise<{ token: string; settings: IncomingMessageSettingsResponse }> {
  const userSnapshot = await getUserDocRef(userId).get();
  const currentSettings = getIncomingSettings(userSnapshot.data());
  if (!currentSettings.defaultImportSourceId) {
    throw new Error("Choose a default destination account before generating a token.");
  }

  const token = createIncomingToken();
  const tokenHash = hashIncomingToken(token);
  const batch = adminDb().batch();
  const now = FieldValue.serverTimestamp();

  if (currentSettings.activeTokenHash) {
    batch.set(
      getTokenRef(currentSettings.activeTokenHash),
      {
        status: "revoked" satisfies IncomingMessageTokenStatus,
        revokedAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  batch.set(getTokenRef(tokenHash), {
    userId,
    status: "active" satisfies IncomingMessageTokenStatus,
    createdAt: now,
    updatedAt: now,
    lastUsedAt: null,
  });
  batch.set(
    getUserDocRef(userId),
    {
      incomingMessageSettings: {
        defaultImportSourceId: currentSettings.defaultImportSourceId,
        autoImportReady: currentSettings.autoImportReady,
        activeTokenHash: tokenHash,
        tokenCreatedAt: now,
        tokenLastUsedAt: null,
      },
      updatedAt: now,
    },
    { merge: true }
  );
  await batch.commit();

  return {
    token,
    settings: await getIncomingMessageSettingsServer(userId),
  };
}

export async function revokeIncomingMessageTokenServer(
  userId: string
): Promise<IncomingMessageSettingsResponse> {
  const userSnapshot = await getUserDocRef(userId).get();
  const currentSettings = getIncomingSettings(userSnapshot.data());
  if (!currentSettings.activeTokenHash) {
    return createIncomingSettingsResponse(currentSettings);
  }

  const now = FieldValue.serverTimestamp();
  const batch = adminDb().batch();
  batch.set(
    getTokenRef(currentSettings.activeTokenHash),
    {
      status: "revoked" satisfies IncomingMessageTokenStatus,
      revokedAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
  batch.set(
    getUserDocRef(userId),
    {
      incomingMessageSettings: {
        defaultImportSourceId: currentSettings.defaultImportSourceId,
        autoImportReady: currentSettings.autoImportReady,
        activeTokenHash: null,
        tokenCreatedAt: null,
        tokenLastUsedAt: null,
      },
      updatedAt: now,
    },
    { merge: true }
  );
  await batch.commit();

  return getIncomingMessageSettingsServer(userId);
}

export async function enqueueIncomingMessageServer(
  token: string,
  message: string
): Promise<void> {
  const tokenHash = hashIncomingToken(token);
  const tokenSnapshot = await getTokenRef(tokenHash).get();

  if (!tokenSnapshot.exists) {
    throw new Error("Invalid token.");
  }

  const tokenData = tokenSnapshot.data() as
    | { userId?: string; status?: IncomingMessageTokenStatus }
    | undefined;

  if (!tokenData?.userId || tokenData.status !== "active") {
    throw new Error("Invalid token.");
  }

  const userSnapshot = await getUserDocRef(tokenData.userId).get();
  const incomingSettings = getIncomingSettings(userSnapshot.data());

  if (incomingSettings.activeTokenHash !== tokenHash) {
    throw new Error("Invalid token.");
  }

  if (!incomingSettings.defaultImportSourceId) {
    throw new Error("Incoming message handling is not configured.");
  }

  const importSource = await getImportSourceServer(tokenData.userId, incomingSettings.defaultImportSourceId);
  if (!importSource) {
    throw new Error("Incoming message handling is not configured.");
  }

  const now = FieldValue.serverTimestamp();
  const batch = adminDb().batch();
  const messageRef = getIncomingMessagesCollection(tokenData.userId).doc();
  batch.set(messageRef, {
    status: "queued",
    rawMessage: message.trim(),
    receivedAt: now,
    importSourceId: importSource.id,
    importSourceName: importSource.name,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(
    getTokenRef(tokenHash),
    {
      lastUsedAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
  batch.set(
    getUserDocRef(tokenData.userId),
    {
      incomingMessageSettings: {
        defaultImportSourceId: incomingSettings.defaultImportSourceId,
        autoImportReady: incomingSettings.autoImportReady,
        activeTokenHash: incomingSettings.activeTokenHash,
        tokenCreatedAt: incomingSettings.tokenCreatedAt ?? null,
        tokenLastUsedAt: now,
      },
      updatedAt: now,
    },
    { merge: true }
  );
  await batch.commit();
}

async function commitIncomingMessageTransactionsServer(
  userId: string,
  candidates: IncomingMessageCommitCandidate[]
): Promise<number> {
  if (candidates.length === 0) {
    return 0;
  }

  const groupedBySource = new Map<
    string,
    {
      importSourceId: string | null;
      importSourceName: string | null;
      items: IncomingMessageCommitCandidate[];
    }
  >();

  for (const candidate of candidates) {
    const reviewIssues = validateParsedTransactionReview(candidate.transaction);
    if (reviewIssues.some((issue) => issue.severity === "error")) {
      throw new Error("Resolve validation issues before importing queued messages.");
    }

    const key = `${candidate.importSourceId ?? "none"}:${candidate.importSourceName ?? ""}`;
    const group = groupedBySource.get(key);
    if (group) {
      group.items.push(candidate);
      continue;
    }

    groupedBySource.set(key, {
      importSourceId: candidate.importSourceId,
      importSourceName: candidate.importSourceName,
      items: [candidate],
    });
  }

  let imported = 0;
  for (const group of groupedBySource.values()) {
    const result = await createBulkTransactionsServer(
      userId,
      group.importSourceId,
      group.items.map((item) => item.transaction),
      group.importSourceName || undefined
    );
    imported += result.imported;

    const batch = adminDb().batch();
    group.items.forEach((item, index) => {
      batch.set(
        getIncomingMessagesCollection(userId).doc(item.incomingMessageId),
        {
          status: "imported",
          importedAt: FieldValue.serverTimestamp(),
          importedTransactionId: result.transactionIds[index] || null,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });
    await batch.commit();
  }

  return imported;
}

export async function processIncomingMessagesServer(
  userId: string,
  timezone: string
): Promise<IncomingMessageProcessResponse> {
  await maybeRequeueStaleProcessingMessages(userId);
  const claimedMessages = await claimQueuedIncomingMessages(userId);

  if (claimedMessages.length === 0) {
    const summary = await getIncomingMessageSummaryServer(userId);
    return {
      processedCount: 0,
      claimedCount: 0,
      autoImportedCount: 0,
      shouldRedirectToReview: summary.awaitingReview > 0,
      summary,
    };
  }

  const userSnapshot = await getUserDocRef(userId).get();
  const incomingSettings = getIncomingSettings(userSnapshot.data());

  const parseResults = await parseIncomingMessageBatchWithGemini(
    claimedMessages.map((message) => ({
      id: message.id,
      rawMessage: message.rawMessage,
      receivedAt: message.receivedAt,
    })),
    timezone
  );

  const rules = await getRulesServer(userId);
  const seededTransactionsByMessageId = new Map<string, ParsedTransaction>();

  for (const message of claimedMessages) {
    const parseResult = parseResults[message.id] || createFallbackParseResult(
      message.id,
      "Model could not parse this message."
    );
    seededTransactionsByMessageId.set(message.id, createIncomingSeedTransaction(message, parseResult));
  }

  const sourceGroups = new Map<
    string,
    {
      importSourceId: string | null;
      importSourceName: string | null;
      transactions: ParsedTransaction[];
    }
  >();

  for (const message of claimedMessages) {
    const key = `${message.importSourceId ?? "none"}:${message.importSourceName ?? ""}`;
    const existingGroup = sourceGroups.get(key);
    if (existingGroup) {
      existingGroup.transactions.push(seededTransactionsByMessageId.get(message.id)!);
      continue;
    }

    sourceGroups.set(key, {
      importSourceId: message.importSourceId,
      importSourceName: message.importSourceName,
      transactions: [seededTransactionsByMessageId.get(message.id)!],
    });
  }

  const preparedTransactionsById = new Map<string, ParsedTransaction>();

  for (const group of sourceGroups.values()) {
    const skipIds = new Set(
      group.transactions
        .filter((transaction) => shouldSkipMerchantCleanup(transaction))
        .map((transaction) => transaction.id)
    );

    const prepared = await prepareTransactionsForImportReview({
      userId,
      transactions: group.transactions,
      rules,
      importSourceId: group.importSourceId,
      importSourceName: group.importSourceName,
      cleanupBatch: cleanupMerchantBatch,
      categorizeBatch: categorizeMerchantBatch,
      skipMerchantCleanupIds: skipIds,
    });

    for (const transaction of prepared.transactions) {
      const parseResult = parseResults[transaction.id] || createFallbackParseResult(
        transaction.id,
        "Model could not parse this message."
      );
      const updatedReviewIssues = dedupeReviewIssues([
        ...(transaction.reviewIssues || []),
        ...buildReviewIssues(
          claimedMessages.find((message) => message.id === transaction.id)?.rawMessage || "",
          parseResult,
          transaction
        ),
      ]);
      preparedTransactionsById.set(transaction.id, {
        ...transaction,
        selected: !updatedReviewIssues.some((issue) => issue.severity === "error"),
        reviewIssues: updatedReviewIssues,
      });
    }
  }

  const batch = adminDb().batch();
  for (const message of claimedMessages) {
    const parseResult = parseResults[message.id] || createFallbackParseResult(
      message.id,
      "Model could not parse this message."
    );
    const preparedTransaction = preparedTransactionsById.get(message.id)!;
    batch.set(
      getIncomingMessagesCollection(userId).doc(message.id),
      {
        status: "awaiting_review",
        processingStartedAt: null,
        parseStatus: parseResult.status,
        fieldConfidence: sanitizeForFirestore(parseResult.fieldConfidence),
        parseResult: sanitizeForFirestore(parseResult),
        dateOnlyIso: parseResult.extracted.dateIso,
        reviewDraft: serializeReviewDraft(preparedTransaction),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();

  let autoImportedCount = 0;
  if (incomingSettings.autoImportReady) {
    const autoImportCandidates = claimedMessages
      .map((message): IncomingMessageCommitCandidate | null => {
        const preparedTransaction = preparedTransactionsById.get(message.id);
        if (!preparedTransaction || (preparedTransaction.reviewIssues || []).length > 0) {
          return null;
        }

        return {
          incomingMessageId: message.id,
          importSourceId: message.importSourceId,
          importSourceName: message.importSourceName,
          transaction: {
            ...preparedTransaction,
            selected: true,
          },
        };
      })
      .filter((candidate): candidate is IncomingMessageCommitCandidate => Boolean(candidate));

    autoImportedCount = await commitIncomingMessageTransactionsServer(userId, autoImportCandidates);
  }

  const summary = await getIncomingMessageSummaryServer(userId);
  return {
    processedCount: claimedMessages.length,
    claimedCount: claimedMessages.length,
    autoImportedCount,
    shouldRedirectToReview: summary.awaitingReview > 0,
    summary,
  };
}

export async function getIncomingMessageReviewServer(
  userId: string
): Promise<IncomingMessageReviewResponse> {
  const [awaitingReviewSnapshot, failedParseSnapshot, summary] = await Promise.all([
    getIncomingMessagesCollection(userId).where("status", "==", "awaiting_review").get(),
    getIncomingMessagesCollection(userId).where("status", "==", "failed_parse").get(),
    getIncomingMessageSummaryServer(userId),
  ]);

  const items = [...awaitingReviewSnapshot.docs, ...failedParseSnapshot.docs]
    .map((messageDoc) => deserializeReviewItem(messageDoc.id, messageDoc.data() as StoredIncomingMessage))
    .filter((item): item is IncomingMessageReviewItem => Boolean(item));

  return toIncomingReviewResponse(items, summary);
}

export async function commitIncomingMessageReviewServer(
  userId: string,
  items: IncomingMessageCommitTransactionInput[]
): Promise<{ imported: number }> {
  const selectedItems = items.filter((item) => item.transaction.selected);
  if (selectedItems.length === 0) {
    return { imported: 0 };
  }

  const snapshots = await Promise.all(
    selectedItems.map((item) => getIncomingMessagesCollection(userId).doc(item.incomingMessageId).get())
  );
  const candidates: IncomingMessageCommitCandidate[] = [];

  for (let index = 0; index < selectedItems.length; index += 1) {
    const snapshot = snapshots[index];
    const selectedItem = selectedItems[index];

    if (!snapshot.exists) {
      throw new Error("One or more incoming messages no longer exist.");
    }

    const data = snapshot.data() as StoredIncomingMessage;
    if (!isReviewPendingStatus(data.status)) {
      throw new Error("One or more incoming messages are no longer awaiting review.");
    }

    const transaction: ParsedTransaction = {
      id: selectedItem.transaction.id,
      date: new Date(selectedItem.transaction.dateIso),
      name: selectedItem.transaction.name,
      rawDescription: selectedItem.transaction.rawDescription,
      cleanedMerchant: selectedItem.transaction.cleanedMerchant,
      amount: selectedItem.transaction.amount,
      type: selectedItem.transaction.type,
      categoryId: selectedItem.transaction.categoryId,
      tagIds: selectedItem.transaction.tagIds || [],
      notes: selectedItem.transaction.notes,
      selected: true,
      categorizationConfidence: selectedItem.transaction.categorizationConfidence,
      categorizationTier: selectedItem.transaction.categorizationTier,
      categorizationSource: selectedItem.transaction.categorizationSource,
      merchantDecision: selectedItem.transaction.merchantDecision,
      categoryDecision: selectedItem.transaction.categoryDecision,
    };

    candidates.push({
      incomingMessageId: selectedItem.incomingMessageId,
      importSourceId: data.importSourceId ?? null,
      importSourceName: data.importSourceName ?? null,
      transaction,
    });
  }

  return { imported: await commitIncomingMessageTransactionsServer(userId, candidates) };
}

export async function discardIncomingMessagesServer(
  userId: string,
  incomingMessageIds: string[]
): Promise<{ discarded: number }> {
  const snapshots = await Promise.all(
    incomingMessageIds.map((incomingMessageId) => getIncomingMessagesCollection(userId).doc(incomingMessageId).get())
  );

  snapshots.forEach((snapshot) => {
    if (!snapshot.exists) {
      throw new Error("One or more incoming messages no longer exist.");
    }

    const data = snapshot.data() as StoredIncomingMessage;
    if (!isReviewPendingStatus(data.status)) {
      throw new Error("One or more incoming messages are no longer awaiting review.");
    }
  });

  const batch = adminDb().batch();
  incomingMessageIds.forEach((incomingMessageId) => {
    batch.set(
      getIncomingMessagesCollection(userId).doc(incomingMessageId),
      {
        status: "discarded",
        discardedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  });
  await batch.commit();
  return { discarded: incomingMessageIds.length };
}

export async function deleteIncomingMessageTokenServer(userId: string): Promise<void> {
  const userSnapshot = await getUserDocRef(userId).get();
  const settings = getIncomingSettings(userSnapshot.data());
  if (!settings.activeTokenHash) {
    return;
  }

  await getTokenRef(settings.activeTokenHash).delete().catch(() => {});
}
