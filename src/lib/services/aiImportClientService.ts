import {
  CategorizationResult,
  CategorizeBatchItem,
  CleanupBatchItem,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";
import { auth } from "@/lib/firebase/config";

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

async function getAuthHeaders(): Promise<HeadersInit> {
  const currentUser = auth().currentUser;
  if (!currentUser) {
    throw new Error("Not authenticated");
  }

  const token = await currentUser.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error || "AI request failed.");
  }

  return (await response.json()) as T;
}

export async function cleanupMerchantRequest(
  input: CleanupSingleInput & { userId?: string }
): Promise<MerchantCleanupResult> {
  const response = await fetch("/api/ai/merchant/cleanup", {
    method: "POST",
    headers: await getAuthHeaders(),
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
  items: CleanupBatchItem[]
): Promise<Record<string, MerchantCleanupResult>> {
  const response = await fetch("/api/ai/merchant/cleanup-batch", {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ items }),
  });

  const payload = await parseJsonResponse<{ results: Record<string, MerchantCleanupResult> }>(
    response
  );
  return payload.results;
}

export async function categorizeMerchantRequest(
  input: CategorizeSingleInput & { userId?: string }
): Promise<CategorizationResult> {
  const response = await fetch("/api/ai/categorize", {
    method: "POST",
    headers: await getAuthHeaders(),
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
  const response = await fetch("/api/ai/categorize-batch", {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ items, importSourceId }),
  });

  const payload = await parseJsonResponse<{ results: Record<string, CategorizationResult> }>(
    response
  );
  return payload.results;
}
