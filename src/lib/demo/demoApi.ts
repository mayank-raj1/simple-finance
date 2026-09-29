/**
 * In-browser replacement for the app's authenticated API routes in demo mode.
 *
 * `fetchWithFirebaseAuth` delegates here when `NEXT_PUBLIC_DEMO_MODE=true`, so AI features,
 * the incoming-message review queue and server-only features behave plausibly without any
 * network calls, reading from and writing to the same fake store the rest of the app uses.
 */
import type { CategorizationResult, MerchantCleanupResult, CleanupBatchItem, CategorizeBatchItem } from "@/lib/types/aiImport";
import type {
  IncomingMessageCommitTransactionInput,
  IncomingMessageReviewResponse,
  IncomingMessageSettingsResponse,
  IncomingMessageSummary,
} from "@/lib/types/incomingMessage";
import { DEFAULT_CATEGORIES } from "@/lib/data/defaultCategories";
import { DEMO_DISABLED_MESSAGE, DEMO_USER_ID } from "./config";
import { buildDemoChatReply, buildDemoChatTitle, cleanupDemoMerchant, type DemoLedgerEntry } from "./demoAi";
import { getDemoFirestore } from "./demoStore";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from "./fakeFirestore";
import type { DemoIncomingReviewPayload } from "./seedData";
import { demoCategoryId } from "./merchants";

const userPath = ["users", DEMO_USER_ID] as const;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function disabled(): Response {
  return json({ error: DEMO_DISABLED_MESSAGE }, 403);
}

/** Simulated model latency so loading states are visible (but short). */
function think(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function tierFor(confidence: number): "green" | "yellow" | "red" {
  if (confidence >= 0.8) return "green";
  if (confidence >= 0.6) return "yellow";
  return "red";
}

function normalizePattern(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/[^a-z0-9* ]/g, "")
    .trim();
}

function categoryIdForName(name: string | null, type: "income" | "expense" = "expense"): string | null {
  if (!name) return null;
  const category = DEFAULT_CATEGORIES.find((item) => item.name === name);
  if (!category) return null;
  if ((type === "income") !== (category.classification === "income")) return null;
  return demoCategoryId(name);
}

async function readBody<T>(init: RequestInit): Promise<T> {
  if (!init.body || typeof init.body !== "string") return {} as T;
  return JSON.parse(init.body) as T;
}

// ---------------------------------------------------------------------------
// AI: merchant cleanup & categorisation
// ---------------------------------------------------------------------------

function categorize(rawDescription: string, cleanedMerchant: string | undefined, type?: "income" | "expense"): CategorizationResult {
  const cleanup = cleanupDemoMerchant(cleanedMerchant ? `${rawDescription} ${cleanedMerchant}` : rawDescription);
  const categoryId = categoryIdForName(cleanup.categoryName, type);
  const confidence = categoryId ? cleanup.confidence : 0.35;
  return {
    rawDescription,
    rawPattern: normalizePattern(rawDescription),
    cleanedMerchant: cleanedMerchant || cleanup.cleanedName,
    categoryId,
    confidence,
    tier: tierFor(confidence),
    source: categoryId ? (cleanup.source === "memory" ? "memory" : "ai") : "default",
    subcategory: null,
  };
}

function cleanup(item: Pick<CleanupBatchItem, "rawDescription" | "overrideCleanedName" | "categoryId" | "type">, includeCategorization: boolean): MerchantCleanupResult {
  const result = cleanupDemoMerchant(item.rawDescription);
  const override = item.overrideCleanedName?.trim();
  const cleanedName = override || result.cleanedName;
  const confidence = override ? 1 : result.confidence;
  const categoryId = item.categoryId ?? categoryIdForName(result.categoryName, item.type);

  return {
    rawDescription: item.rawDescription,
    rawPattern: normalizePattern(item.rawDescription),
    cleanedName,
    confidence,
    tier: tierFor(confidence),
    source: override ? "user_override" : result.source,
    categoryId,
    subcategory: null,
    ...(includeCategorization
      ? { categorization: categorize(item.rawDescription, cleanedName, item.type) }
      : {}),
  };
}

async function applyCleanupToExistingTransactions(result: MerchantCleanupResult): Promise<number> {
  const db = getDemoFirestore();
  const snapshot = await getDocs(collection(db, ...userPath, "transactions"));
  const matches = snapshot.docs.filter(
    (snap) => normalizePattern(String(snap.data().rawDescription ?? "")) === result.rawPattern
  );
  if (matches.length === 0) return 0;

  const categoryDoc = result.categoryId
    ? await getDoc(doc(db, ...userPath, "categories", result.categoryId))
    : null;
  const category = categoryDoc?.exists() ? categoryDoc.data() : null;
  const batch = writeBatch(db);
  for (const match of matches) {
    batch.update(match.ref, {
      name: result.cleanedName,
      cleanedMerchant: result.cleanedName,
      ...(category
        ? { categoryId: result.categoryId, categoryName: category?.name ?? null, categoryColor: category?.color ?? null }
        : {}),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return matches.length;
}

async function upsertMerchantMapping(result: MerchantCleanupResult): Promise<void> {
  const db = getDemoFirestore();
  const id = `demo-mapping-${result.rawPattern.replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "unknown"}`;
  const ref = doc(db, ...userPath, "merchantMappings", id);
  const existing = await getDoc(ref);
  await setDoc(
    ref,
    {
      rawPattern: result.rawPattern,
      cleanedName: result.cleanedName,
      category: result.categoryId,
      subcategory: null,
      confidence: result.confidence,
      source: result.source,
      useCount: ((existing.data()?.useCount as number | undefined) ?? 0) + 1,
      lastUsed: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true }
  );
}

// ---------------------------------------------------------------------------
// AI chat
// ---------------------------------------------------------------------------

async function loadLedger(): Promise<DemoLedgerEntry[]> {
  const db = getDemoFirestore();
  const snapshot = await getDocs(collection(db, ...userPath, "transactions"));
  return snapshot.docs
    .map((snap) => snap.data())
    .filter((data) => !data.excluded && data.date instanceof Timestamp)
    .map((data) => ({
      date: (data.date as Timestamp).toDate(),
      type: data.type === "income" ? "income" : "expense",
      amount: Number(data.amount) || 0,
      categoryName: (data.categoryName as string | null) ?? "Uncategorized",
      merchant: String(data.cleanedMerchant ?? data.name ?? ""),
    }));
}

async function respondToChat(chatId: string, message: string): Promise<string> {
  const db = getDemoFirestore();
  const messagesRef = collection(db, ...userPath, "chats", chatId, "messages");
  const chatRef = doc(db, ...userPath, "chats", chatId);

  await setDoc(doc(messagesRef), { role: "user", content: message, createdAt: Timestamp.now() });
  await think(900);
  const reply = buildDemoChatReply(message, await loadLedger(), new Date());
  await setDoc(doc(messagesRef), { role: "assistant", content: reply, createdAt: Timestamp.now() });
  await setDoc(chatRef, { updatedAt: serverTimestamp() }, { merge: true });
  return reply;
}

// ---------------------------------------------------------------------------
// Incoming messages
// ---------------------------------------------------------------------------

async function loadIncoming(): Promise<Array<{ id: string; data: DocumentData }>> {
  const db = getDemoFirestore();
  const snapshot = await getDocs(collection(db, ...userPath, "incomingMessages"));
  return snapshot.docs.map((snap) => ({ id: snap.id, data: snap.data() }));
}

async function incomingSummary(): Promise<IncomingMessageSummary> {
  const messages = await loadIncoming();
  return {
    queued: messages.filter((m) => m.data.status === "queued").length,
    processing: messages.filter((m) => m.data.status === "processing").length,
    awaitingReview: messages.filter((m) => m.data.status === "awaiting_review").length,
  };
}

async function incomingSettings(): Promise<IncomingMessageSettingsResponse> {
  const db = getDemoFirestore();
  const profile = (await getDoc(doc(db, ...userPath))).data() ?? {};
  const settings = (profile.incomingMessageSettings ?? {}) as DocumentData;
  return {
    defaultImportSourceId: (settings.defaultImportSourceId as string | null) ?? null,
    autoImportReady: Boolean(settings.autoImportReady),
    hasActiveToken: false,
    tokenCreatedAtIso: null,
    tokenLastUsedAtIso: null,
  };
}

async function incomingReview(): Promise<IncomingMessageReviewResponse> {
  const db = getDemoFirestore();
  const sourcesSnapshot = await getDocs(collection(db, ...userPath, "importSources"));
  const sourceNames = new Map(sourcesSnapshot.docs.map((snap) => [snap.id, String(snap.data().name ?? "")]));
  const messages = (await loadIncoming()).filter((m) => m.data.status === "awaiting_review");

  const items = messages.map(({ id, data }) => {
    const review = data.demoReview as DemoIncomingReviewPayload;
    const receivedAt = data.receivedAt instanceof Timestamp ? data.receivedAt.toDate().toISOString() : null;
    return {
      incomingMessageId: id,
      receivedAtIso: receivedAt,
      dateOnlyIso: review.dateOnlyIso,
      parseStatus: review.parseStatus,
      fieldConfidence: review.fieldConfidence,
      importSourceId: review.importSourceId,
      importSourceName: review.importSourceId ? sourceNames.get(review.importSourceId) ?? null : null,
      transaction: {
        id: `incoming-${id}`,
        name: review.cleanedMerchant,
        rawDescription: review.rawDescription,
        cleanedMerchant: review.cleanedMerchant,
        amount: review.amount,
        type: review.type,
        categoryId: review.categoryId ?? undefined,
        aiSuggestedCategoryId: review.categoryId ?? undefined,
        categorizationConfidence: review.categorizationConfidence,
        categorizationTier: review.categorizationTier,
        categorizationSource: review.categorizationSource,
        tagIds: [],
        notes: typeof data.message === "string" ? `From message: ${data.message}` : undefined,
        selected: review.categorizationTier !== "red",
      },
    };
  });

  return { items, summary: await incomingSummary() };
}

async function commitIncoming(items: IncomingMessageCommitTransactionInput[]): Promise<{ imported: number }> {
  const db = getDemoFirestore();
  const selected = items.filter((item) => item.transaction.selected);
  if (selected.length === 0) return { imported: 0 };

  const categoriesSnapshot = await getDocs(collection(db, ...userPath, "categories"));
  const categories = new Map(categoriesSnapshot.docs.map((snap) => [snap.id, snap.data()]));
  const sourcesSnapshot = await getDocs(collection(db, ...userPath, "importSources"));
  const sources = new Map(sourcesSnapshot.docs.map((snap) => [snap.id, snap.data()]));
  const messages = new Map((await loadIncoming()).map((m) => [m.id, m.data]));
  const batch = writeBatch(db);

  for (const item of selected) {
    const tx = item.transaction;
    const category = tx.categoryId ? categories.get(tx.categoryId) : undefined;
    const review = messages.get(item.incomingMessageId)?.demoReview as DemoIncomingReviewPayload | undefined;
    const sourceId = review?.importSourceId ?? null;
    const source = sourceId ? sources.get(sourceId) : undefined;

    batch.set(doc(collection(db, ...userPath, "transactions")), {
      type: tx.type,
      name: tx.cleanedMerchant || tx.name,
      amount: Math.abs(tx.amount),
      currency: "USD",
      date: Timestamp.fromDate(new Date(tx.dateIso)),
      categoryId: tx.categoryId || null,
      categoryName: category?.name ?? null,
      categoryColor: category?.color ?? null,
      tagIds: tx.tagIds ?? [],
      notes: tx.notes ?? null,
      excluded: false,
      rawDescription: tx.rawDescription || tx.name,
      cleanedMerchant: tx.cleanedMerchant || tx.name,
      categorizationConfidence: tx.categorizationConfidence ?? null,
      categorizationTier: tx.categorizationTier ?? null,
      categorizationSource: tx.categorizationSource ?? null,
      importSourceId: sourceId,
      importSourceName: (source?.name as string | undefined) ?? null,
      incomingMessageId: item.incomingMessageId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, ...userPath, "incomingMessages", item.incomingMessageId),
      { status: "imported", importedAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  await batch.commit();
  return { imported: selected.length };
}

async function discardIncoming(ids: string[]): Promise<{ discarded: number }> {
  const db = getDemoFirestore();
  const batch = writeBatch(db);
  for (const id of ids) {
    batch.set(
      doc(db, ...userPath, "incomingMessages", id),
      { status: "discarded", discardedAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  await batch.commit();
  return { discarded: ids.length };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

function resolvePath(input: RequestInfo | URL): string {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, "http://demo.local").pathname.replace(/\/+$/, "");
}

export async function handleDemoApiRequest(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const path = resolvePath(input);
  const method = (init.method ?? "GET").toUpperCase();

  try {
    switch (`${method} ${path}`) {
      // --- AI import pipeline ---
      case "POST /api/ai/merchant/cleanup": {
        const body = await readBody<CleanupBatchItem & { applyToExistingTransactions?: boolean }>(init);
        await think(400);
        const result = cleanup(body, false);
        await upsertMerchantMapping(result);
        const affectedTransactions = body.applyToExistingTransactions
          ? await applyCleanupToExistingTransactions(result)
          : undefined;
        return json({ ...result, ...(affectedTransactions !== undefined ? { affectedTransactions } : {}) });
      }
      case "POST /api/ai/merchant/cleanup-batch": {
        const body = await readBody<{ items: CleanupBatchItem[]; includeCategorization?: boolean }>(init);
        await think(700);
        const results: Record<string, MerchantCleanupResult> = {};
        for (const item of body.items ?? []) {
          results[item.id] = cleanup(item, Boolean(body.includeCategorization));
        }
        return json({ results });
      }
      case "POST /api/ai/categorize": {
        const body = await readBody<{ rawDescription: string; cleanedMerchant: string; type?: "income" | "expense" }>(init);
        await think(350);
        return json(categorize(body.rawDescription, body.cleanedMerchant, body.type));
      }
      case "POST /api/ai/categorize-batch": {
        const body = await readBody<{ items: CategorizeBatchItem[] }>(init);
        await think(600);
        const results: Record<string, CategorizationResult> = {};
        for (const item of body.items ?? []) {
          results[item.id] = categorize(item.rawDescription, item.cleanedMerchant, item.type);
        }
        return json({ results });
      }

      // --- AI chat ---
      case "POST /api/ai/chat/respond": {
        const body = await readBody<{ chatId: string; message: string }>(init);
        if (!body.chatId || !body.message?.trim()) {
          return json({ error: "Invalid chat request." }, 400);
        }
        return json({ response: await respondToChat(body.chatId, body.message.trim()) });
      }
      case "POST /api/ai/chat/title": {
        const body = await readBody<{ firstMessage: string }>(init);
        return json({ title: buildDemoChatTitle(body.firstMessage ?? "") });
      }

      // --- Incoming messages ---
      case "GET /api/incoming/settings":
        return json(await incomingSettings());
      case "POST /api/incoming/settings": {
        const body = await readBody<{ defaultImportSourceId: string | null; autoImportReady?: boolean }>(init);
        await updateDoc(doc(getDemoFirestore(), ...userPath), {
          "incomingMessageSettings.defaultImportSourceId": body.defaultImportSourceId ?? null,
          "incomingMessageSettings.autoImportReady": Boolean(body.autoImportReady),
          updatedAt: serverTimestamp(),
        });
        return json(await incomingSettings());
      }
      case "POST /api/incoming/token":
      case "DELETE /api/incoming/token":
        return disabled();
      case "POST /api/incoming/process": {
        await think(500);
        const summary = await incomingSummary();
        return json({
          processedCount: 0,
          claimedCount: 0,
          autoImportedCount: 0,
          shouldRedirectToReview: summary.awaitingReview > 0,
          summary,
        });
      }
      case "GET /api/incoming/review":
        return json(await incomingReview());
      case "GET /api/incoming/summary":
        return json(await incomingSummary());
      case "POST /api/incoming/commit": {
        const body = await readBody<{ transactions: IncomingMessageCommitTransactionInput[] }>(init);
        return json(await commitIncoming(body.transactions ?? []));
      }
      case "POST /api/incoming/discard": {
        const body = await readBody<{ incomingMessageIds: string[] }>(init);
        if (!body.incomingMessageIds?.length) {
          return json({ error: "Invalid incoming discard request." }, 400);
        }
        return json(await discardIncoming(body.incomingMessageIds));
      }

      // --- Server-only features disabled in the demo ---
      case "POST /api/account/delete":
      case "POST /api/notifications/subscribe":
      case "POST /api/notifications/unsubscribe":
      case "POST /api/notifications/send":
        return disabled();

      default:
        return json({ error: `Not available in demo mode: ${method} ${path}` }, 404);
    }
  } catch (error) {
    console.error("Demo API handler failed", { method, path, error });
    return json({ error: error instanceof Error ? error.message : "Demo request failed." }, 500);
  }
}
