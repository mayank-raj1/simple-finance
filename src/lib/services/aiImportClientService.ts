import {
  CleanupBatchItem,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";

interface CleanupSingleInput {
  userId: string;
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error || "AI request failed.");
  }

  return (await response.json()) as T;
}

export async function cleanupMerchantRequest(
  input: CleanupSingleInput
): Promise<MerchantCleanupResult> {
  const response = await fetch("/api/ai/merchant/cleanup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  return parseJsonResponse<MerchantCleanupResult>(response);
}

export async function cleanupMerchantBatchRequest(
  userId: string,
  items: CleanupBatchItem[]
): Promise<Record<string, MerchantCleanupResult>> {
  const response = await fetch("/api/ai/merchant/cleanup-batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, items }),
  });

  const payload = await parseJsonResponse<{ results: Record<string, MerchantCleanupResult> }>(
    response
  );
  return payload.results;
}
