import {
  CategorizationResult,
  CategorizeBatchItem,
  CleanupBatchItem,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";
import { fetchWithFirebaseAuth } from "@/lib/services/firebaseAuthenticatedApiClient";

interface CategorizeSingleInput {
  rawDescription: string;
  cleanedMerchant: string;
  importSourceId?: string | null;
  type?: "income" | "expense";
}

interface CleanupSingleInput {
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
}

interface CleanupBatchRequestOptions {
  includeCategorization?: boolean;
  importSourceId?: string | null;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; details?: unknown }
      | null;
    const baseMessage = payload?.error || "AI request failed.";
    if (typeof payload?.details === "string" && payload.details.trim()) {
      throw new Error(`${baseMessage} Details: ${payload.details}`);
    }
    if (payload?.details) {
      throw new Error(`${baseMessage} Details: ${JSON.stringify(payload.details)}`);
    }
    throw new Error(baseMessage);
  }

  return (await response.json()) as T;
}

export async function cleanupMerchantRequest(
  input: CleanupSingleInput & { userId?: string }
): Promise<MerchantCleanupResult> {
  const response = await fetchWithFirebaseAuth("/api/ai/merchant/cleanup", {
    method: "POST",
    body: JSON.stringify({
      rawDescription: input.rawDescription,
      overrideCleanedName: input.overrideCleanedName,
      categoryId: input.categoryId,
      applyToExistingTransactions: input.applyToExistingTransactions,
    }),
  });

  return parseJsonResponse<MerchantCleanupResult>(response);
}

export async function cleanupMerchantBatchRequest(
  _userId: string,
  items: CleanupBatchItem[],
  options?: CleanupBatchRequestOptions
): Promise<Record<string, MerchantCleanupResult>> {
  const response = await fetchWithFirebaseAuth("/api/ai/merchant/cleanup-batch", {
    method: "POST",
    body: JSON.stringify({
      items,
      includeCategorization: options?.includeCategorization,
      importSourceId: options?.importSourceId,
    }),
  });

  const payload = await parseJsonResponse<{ results: Record<string, MerchantCleanupResult> }>(
    response
  );
  return payload.results;
}

export async function categorizeMerchantRequest(
  input: CategorizeSingleInput & { userId?: string }
): Promise<CategorizationResult> {
  const response = await fetchWithFirebaseAuth("/api/ai/categorize", {
    method: "POST",
    body: JSON.stringify({
      rawDescription: input.rawDescription,
      cleanedMerchant: input.cleanedMerchant,
      importSourceId: input.importSourceId,
      type: input.type,
    }),
  });

  return parseJsonResponse<CategorizationResult>(response);
}

export async function categorizeMerchantBatchRequest(
  _userId: string,
  items: CategorizeBatchItem[],
  importSourceId?: string | null
): Promise<Record<string, CategorizationResult>> {
  const response = await fetchWithFirebaseAuth("/api/ai/categorize-batch", {
    method: "POST",
    body: JSON.stringify({ items, importSourceId }),
  });

  const payload = await parseJsonResponse<{ results: Record<string, CategorizationResult> }>(
    response
  );
  return payload.results;
}
