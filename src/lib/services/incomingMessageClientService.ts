import { fetchWithFirebaseAuth } from "@/lib/services/firebaseAuthenticatedApiClient";
import {
  IncomingMessageCommitTransactionInput,
  IncomingMessageProcessResponse,
  IncomingMessageReviewItem,
  IncomingMessageReviewResponse,
  IncomingMessageSettingsResponse,
  IncomingMessageSummary,
} from "@/lib/types/incomingMessage";

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; details?: unknown }
      | null;
    const message = payload?.error || "Incoming message request failed.";
    throw new Error(message);
  }

  return (await response.json()) as T;
}

function convertReviewItem(item: IncomingMessageReviewResponse["items"][number]): IncomingMessageReviewItem {
  return {
    ...item.transaction,
    id: item.transaction.id,
    date: item.dateOnlyIso ? new Date(`${item.dateOnlyIso}T12:00:00`) : new Date(NaN),
    incomingMessageId: item.incomingMessageId,
    receivedAtIso: item.receivedAtIso,
    dateOnlyIso: item.dateOnlyIso,
    parseStatus: item.parseStatus,
    fieldConfidence: item.fieldConfidence,
    importSourceId: item.importSourceId,
    importSourceName: item.importSourceName,
  };
}

export async function getIncomingMessageSettingsRequest(): Promise<IncomingMessageSettingsResponse> {
  const response = await fetchWithFirebaseAuth("/api/incoming/settings", {
    method: "GET",
  });

  return parseJsonResponse<IncomingMessageSettingsResponse>(response);
}

export async function saveIncomingMessageSettingsRequest(
  settings: Pick<IncomingMessageSettingsResponse, "defaultImportSourceId" | "autoImportReady">
): Promise<IncomingMessageSettingsResponse> {
  const response = await fetchWithFirebaseAuth("/api/incoming/settings", {
    method: "POST",
    body: JSON.stringify(settings),
  });

  return parseJsonResponse<IncomingMessageSettingsResponse>(response);
}

export async function generateIncomingMessageTokenRequest(): Promise<{
  token: string;
  settings: IncomingMessageSettingsResponse;
}> {
  const response = await fetchWithFirebaseAuth("/api/incoming/token", {
    method: "POST",
  });

  return parseJsonResponse<{ token: string; settings: IncomingMessageSettingsResponse }>(response);
}

export async function revokeIncomingMessageTokenRequest(): Promise<IncomingMessageSettingsResponse> {
  const response = await fetchWithFirebaseAuth("/api/incoming/token", {
    method: "DELETE",
  });

  return parseJsonResponse<IncomingMessageSettingsResponse>(response);
}

export async function processIncomingMessagesRequest(
  timezone: string
): Promise<IncomingMessageProcessResponse> {
  const response = await fetchWithFirebaseAuth("/api/incoming/process", {
    method: "POST",
    body: JSON.stringify({ timezone }),
  });

  return parseJsonResponse<IncomingMessageProcessResponse>(response);
}

export async function getIncomingMessageReviewRequest(): Promise<{
  items: IncomingMessageReviewItem[];
  summary: IncomingMessageReviewResponse["summary"];
}> {
  const response = await fetchWithFirebaseAuth("/api/incoming/review", {
    method: "GET",
  });
  const payload = await parseJsonResponse<IncomingMessageReviewResponse>(response);

  return {
    items: payload.items
      .map(convertReviewItem)
      .sort((left, right) => (left.receivedAtIso || "").localeCompare(right.receivedAtIso || "")),
    summary: payload.summary,
  };
}

export async function getIncomingMessageSummaryRequest(): Promise<IncomingMessageSummary> {
  const response = await fetchWithFirebaseAuth("/api/incoming/summary", {
    method: "GET",
  });

  return parseJsonResponse<IncomingMessageSummary>(response);
}

export async function commitIncomingMessageReviewRequest(
  transactions: IncomingMessageCommitTransactionInput[]
): Promise<{ imported: number }> {
  const response = await fetchWithFirebaseAuth("/api/incoming/commit", {
    method: "POST",
    body: JSON.stringify({ transactions }),
  });

  return parseJsonResponse<{ imported: number }>(response);
}

export async function discardIncomingMessagesRequest(
  incomingMessageIds: string[]
): Promise<{ discarded: number }> {
  const response = await fetchWithFirebaseAuth("/api/incoming/discard", {
    method: "POST",
    body: JSON.stringify({ incomingMessageIds }),
  });

  return parseJsonResponse<{ discarded: number }>(response);
}
