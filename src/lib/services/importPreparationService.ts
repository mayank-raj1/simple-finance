import {
  CategorizationResult,
  CategorizeBatchItem,
  CleanupBatchItem,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";
import { ParsedTransaction } from "@/lib/types/import";
import { Rule } from "@/lib/types/rule";
import {
  applyCategorySuggestions,
  applyMerchantCleanupResults,
  applyRuleOverrides,
} from "@/lib/utils/importTransparency";

interface CleanupBatchRunner {
  (
    userId: string,
    items: CleanupBatchItem[],
    options?: {
      includeCategorization?: boolean;
      importSourceId?: string | null;
    }
  ): Promise<Record<string, MerchantCleanupResult>>;
}

interface CategorizeBatchRunner {
  (
    userId: string,
    items: CategorizeBatchItem[],
    importSourceId?: string | null
  ): Promise<Record<string, CategorizationResult>>;
}

export interface PrepareTransactionsForImportReviewInput {
  userId: string;
  transactions: ParsedTransaction[];
  rules: Rule[];
  importSourceId?: string | null;
  importSourceName?: string | null;
  cleanupBatch: CleanupBatchRunner;
  categorizeBatch?: CategorizeBatchRunner;
  skipMerchantCleanupIds?: ReadonlySet<string>;
}

export interface PrepareTransactionsForImportReviewResult {
  transactions: ParsedTransaction[];
}

export async function prepareTransactionsForImportReview(
  input: PrepareTransactionsForImportReviewInput
): Promise<PrepareTransactionsForImportReviewResult> {
  const skipMerchantCleanupIds = input.skipMerchantCleanupIds || new Set<string>();
  const cleanupItems: CleanupBatchItem[] = [];
  const directCategorizeItems: CategorizeBatchItem[] = [];

  for (const transaction of input.transactions) {
    if (skipMerchantCleanupIds.has(transaction.id)) {
      directCategorizeItems.push({
        id: transaction.id,
        rawDescription: transaction.rawDescription || transaction.name,
        cleanedMerchant: transaction.cleanedMerchant || transaction.name,
        type: transaction.type,
      });
      continue;
    }

    cleanupItems.push({
      id: transaction.id,
      rawDescription: transaction.rawDescription || transaction.name,
      type: transaction.type,
    });
  }

  let preparedTransactions = input.transactions.slice();

  if (cleanupItems.length > 0) {
    const cleanupResults = await input.cleanupBatch(input.userId, cleanupItems, {
      includeCategorization: true,
      importSourceId: input.importSourceId,
    });
    preparedTransactions = applyMerchantCleanupResults(preparedTransactions, cleanupResults);
  }

  if (directCategorizeItems.length > 0 && input.categorizeBatch) {
    const categorizationResults = await input.categorizeBatch(
      input.userId,
      directCategorizeItems,
      input.importSourceId
    );
    preparedTransactions = applyCategorySuggestions(
      preparedTransactions,
      categorizationResults
    );
  }

  preparedTransactions = applyRuleOverrides(preparedTransactions, input.rules, {
    importSourceId: input.importSourceId,
    importSourceName: input.importSourceName,
  });

  return {
    transactions: preparedTransactions,
  };
}
