import {
  CategorizationResult,
  MerchantCleanupResult,
} from "@/lib/types/aiImport";
import {
  IMPORT_CONFIDENCE_TIERS,
  IMPORT_DECISION_SOURCES,
  IMPORT_MERCHANT_DECISION_SOURCES,
  ImportCategoryDecision,
  ImportConfidenceTier,
  ImportDecisionSource,
  ImportMerchantDecision,
  ImportMerchantDecisionSource,
  ParsedTransaction,
} from "@/lib/types/import";
import { Rule } from "@/lib/types/rule";
import { applyRules } from "@/lib/utils/ruleEngine";

const DEFAULT_CATEGORY_CONFIDENCE = 0.3;
const DEFAULT_MERCHANT_CONFIDENCE = 0.35;

export interface ImportDecisionSummary {
  tierCounts: Record<ImportConfidenceTier, number>;
  merchantSourceCounts: Record<ImportMerchantDecisionSource, number>;
  categorySourceCounts: Record<ImportDecisionSource, number>;
  renamedMerchants: number;
  needsAttention: number;
  uncategorized: number;
  ruleOverrides: number;
  manualOverrides: number;
}

export interface ImportMappingOverride {
  rawDescription: string;
  cleanedMerchant: string;
  categoryId?: string;
}

export function getImportDecisionSourceLabel(source: ImportDecisionSource): string {
  switch (source) {
    case "memory":
      return "Memory";
    case "ai":
      return "AI";
    case "rule":
      return "Rule";
    case "default":
      return "Source Default";
    case "manual":
      return "Manual";
    case "fallback":
      return "Fallback";
    case "user":
      return "User";
    case "user_override":
      return "Override";
    case "none":
      return "Needs Review";
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

export function getImportMerchantSourceLabel(source: ImportMerchantDecisionSource): string {
  switch (source) {
    case "memory":
      return "Memory";
    case "ai":
      return "AI";
    case "manual":
      return "Manual";
    case "fallback":
      return "Fallback";
    case "user_override":
      return "Override";
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

export function applyMerchantCleanupResults(
  transactions: ParsedTransaction[],
  cleanupResults: Record<string, MerchantCleanupResult>
): ParsedTransaction[] {
  return transactions.map((transaction) => {
    const cleanup = cleanupResults[transaction.id];
    const rawDescription = getRawDescription(transaction);
    const suggestedCleanedMerchant = cleanup?.cleanedName?.trim() || transaction.name;
    const suggestedSource = normalizeMerchantSource(cleanup?.source);
    const suggestedConfidence = clampConfidence(
      cleanup?.confidence,
      DEFAULT_MERCHANT_CONFIDENCE
    );
    const suggestedTier = normalizeTier(cleanup?.tier, suggestedConfidence);
    const categoryDecision = createInitialCategoryDecision(cleanup);
    const nextMerchantDecision: ImportMerchantDecision = {
      rawDescription,
      suggestedCleanedMerchant,
      finalCleanedMerchant: suggestedCleanedMerchant,
      suggestedSource,
      finalSource: suggestedSource,
      suggestedConfidence,
      finalConfidence: suggestedConfidence,
      suggestedTier,
      finalTier: suggestedTier,
    };

    return syncDerivedTransactionFields({
      ...transaction,
      rawDescription,
      cleanedMerchant: suggestedCleanedMerchant,
      name: suggestedCleanedMerchant,
      merchantDecision: nextMerchantDecision,
      categoryDecision,
      ruleApplied: false,
    });
  });
}

export function applyCategorySuggestions(
  transactions: ParsedTransaction[],
  categorizationResults: Record<string, CategorizationResult>
): ParsedTransaction[] {
  return transactions.map((transaction) => {
    const categorization = categorizationResults[transaction.id];
    if (!categorization) {
      return transaction;
    }

    const currentDecision = getCategoryDecision(transaction);
    if (
      currentDecision.finalCategoryId &&
      currentDecision.finalSource !== "none"
    ) {
      return transaction;
    }

    const suggestedCategoryId = categorization.categoryId ?? null;
    const suggestedSource = normalizeDecisionSource(categorization.source);
    const suggestedConfidence = clampConfidence(
      categorization.confidence,
      DEFAULT_CATEGORY_CONFIDENCE
    );
    const suggestedTier = normalizeTier(categorization.tier, suggestedConfidence);
    const nextDecision: ImportCategoryDecision = {
      suggestedCategoryId,
      finalCategoryId: suggestedCategoryId,
      suggestedSource,
      finalSource: suggestedCategoryId ? suggestedSource : "none",
      suggestedConfidence,
      finalConfidence: suggestedConfidence,
      suggestedTier,
      finalTier: suggestedCategoryId ? suggestedTier : suggestedTier,
      ruleApplied: false,
      manualOverride: currentDecision.manualOverride,
    };

    return syncDerivedTransactionFields({
      ...transaction,
      categoryDecision: nextDecision,
    });
  });
}

export function applyRuleOverrides(
  transactions: ParsedTransaction[],
  rules: Rule[],
  context: {
    importSourceId?: string | null;
    importSourceName?: string | null;
  }
): ParsedTransaction[] {
  return transactions.map((transaction) => {
    const ruleResults = applyRules(
      {
        name: transaction.name,
        cleanedMerchant: transaction.cleanedMerchant,
        amount: Math.abs(transaction.amount),
        importSource: context.importSourceName || context.importSourceId || undefined,
        accountId: context.importSourceId || undefined,
      },
      rules
    );

    const ruleCategory = ruleResults.categoryId ?? null;
    if (!ruleCategory || ruleCategory === (transaction.categoryDecision?.finalCategoryId ?? null)) {
      return transaction;
    }

    const currentDecision = getCategoryDecision(transaction);
    const nextDecision: ImportCategoryDecision = {
      ...currentDecision,
      finalCategoryId: ruleCategory,
      finalSource: "rule",
      finalConfidence: 1,
      finalTier: "green",
      ruleApplied: true,
      manualOverride: false,
    };

    return syncDerivedTransactionFields({
      ...transaction,
      categoryDecision: nextDecision,
      ruleApplied: true,
    });
  });
}

export function applyManualImportTransactionUpdate(
  transaction: ParsedTransaction,
  updates: Partial<ParsedTransaction>
): ParsedTransaction {
  const hasMerchantUpdate =
    Object.prototype.hasOwnProperty.call(updates, "cleanedMerchant") ||
    Object.prototype.hasOwnProperty.call(updates, "name");
  const hasCategoryUpdate = Object.prototype.hasOwnProperty.call(updates, "categoryId");
  const currentMerchantDecision = getMerchantDecision(transaction);
  const currentCategoryDecision = getCategoryDecision(transaction);
  let nextMerchantDecision = currentMerchantDecision;
  let nextCategoryDecision = currentCategoryDecision;
  let nextCleanedMerchant = transaction.cleanedMerchant || transaction.name;
  let nextName = transaction.name;

  if (hasMerchantUpdate) {
    nextCleanedMerchant =
      updates.cleanedMerchant ?? updates.name ?? transaction.cleanedMerchant ?? transaction.name;
    nextName = updates.name ?? nextCleanedMerchant;
    nextMerchantDecision = {
      ...currentMerchantDecision,
      finalCleanedMerchant: nextCleanedMerchant,
      finalSource: "manual",
      finalConfidence: 1,
      finalTier: "green",
    };
  }

  if (hasCategoryUpdate) {
    const nextCategoryId = updates.categoryId ?? null;
    nextCategoryDecision = {
      ...currentCategoryDecision,
      finalCategoryId: nextCategoryId,
      finalSource: "manual",
      finalConfidence: 1,
      finalTier: "green",
      ruleApplied: false,
      manualOverride: true,
    };
  }

  return syncDerivedTransactionFields({
    ...transaction,
    ...updates,
    cleanedMerchant: nextCleanedMerchant,
    name: nextName,
    merchantDecision: nextMerchantDecision,
    categoryDecision: nextCategoryDecision,
    ruleApplied: nextCategoryDecision.ruleApplied,
  });
}

export function applyMerchantOverrideToMatchingTransactions(
  transactions: ParsedTransaction[],
  transactionId: string
): ParsedTransaction[] {
  const current = transactions.find((transaction) => transaction.id === transactionId);
  if (!current) {
    return transactions;
  }

  const currentMerchant = (current.cleanedMerchant || current.name || "").trim();
  if (!currentMerchant) {
    return transactions;
  }

  const matchingRawDescription = normalizeText(getRawDescription(current));
  const categoryId = current.categoryDecision?.finalCategoryId ?? current.categoryId;

  return transactions.map((transaction) => {
    if (normalizeText(getRawDescription(transaction)) !== matchingRawDescription) {
      return transaction;
    }

    return applyManualImportTransactionUpdate(transaction, {
      cleanedMerchant: currentMerchant,
      name: currentMerchant,
      categoryId: categoryId ?? undefined,
    });
  });
}

export function summarizeImportDecisions(
  transactions: ParsedTransaction[]
): ImportDecisionSummary {
  const tierCounts = createCountRecord(IMPORT_CONFIDENCE_TIERS);
  const merchantSourceCounts = createCountRecord(IMPORT_MERCHANT_DECISION_SOURCES);
  const categorySourceCounts = createCountRecord(IMPORT_DECISION_SOURCES);
  let renamedMerchants = 0;
  let needsAttention = 0;
  let uncategorized = 0;
  let ruleOverrides = 0;
  let manualOverrides = 0;

  for (const transaction of transactions) {
    const merchantDecision = getMerchantDecision(transaction);
    const categoryDecision = getCategoryDecision(transaction);
    tierCounts[categoryDecision.finalTier] += 1;
    merchantSourceCounts[merchantDecision.finalSource] += 1;
    categorySourceCounts[categoryDecision.finalSource] += 1;

    if (merchantDecision.finalCleanedMerchant.trim() !== merchantDecision.rawDescription.trim()) {
      renamedMerchants += 1;
    }

    if (!categoryDecision.finalCategoryId) {
      uncategorized += 1;
    }
    if (!categoryDecision.finalCategoryId || categoryDecision.finalTier === "red") {
      needsAttention += 1;
    }
    if (categoryDecision.ruleApplied) {
      ruleOverrides += 1;
    }
    if (
      merchantDecision.finalSource === "manual" ||
      categoryDecision.manualOverride
    ) {
      manualOverrides += 1;
    }
  }

  return {
    tierCounts,
    merchantSourceCounts,
    categorySourceCounts,
    renamedMerchants,
    needsAttention,
    uncategorized,
    ruleOverrides,
    manualOverrides,
  };
}

export function collectManualMappingOverrides(
  transactions: ParsedTransaction[]
): ImportMappingOverride[] {
  const byRawDescription = new Map<string, ImportMappingOverride>();

  for (const transaction of transactions) {
    if (!transaction.selected) {
      continue;
    }

    const merchantDecision = getMerchantDecision(transaction);
    const categoryDecision = getCategoryDecision(transaction);
    const shouldPersistOverride =
      merchantDecision.finalSource === "manual" || categoryDecision.manualOverride;
    if (!shouldPersistOverride) {
      continue;
    }

    const rawDescription = getRawDescription(transaction).trim();
    const cleanedMerchant = (transaction.cleanedMerchant || transaction.name || "").trim();
    if (!rawDescription || !cleanedMerchant) {
      continue;
    }

    byRawDescription.set(normalizeText(rawDescription), {
      rawDescription,
      cleanedMerchant,
      categoryId: categoryDecision.finalCategoryId ?? undefined,
    });
  }

  return Array.from(byRawDescription.values());
}

export function getMerchantDecisionExplanation(transaction: ParsedTransaction): string {
  const decision = getMerchantDecision(transaction);

  if (decision.finalSource === "manual") {
    return `You set the merchant to ${decision.finalCleanedMerchant}.`;
  }

  switch (decision.suggestedSource) {
    case "memory":
      return `Matched this description to your saved merchant memory.`;
    case "ai":
      return `AI normalized the merchant name from the raw bank text.`;
    case "fallback":
      return `Used a heuristic cleanup because there was no prior merchant match.`;
    case "user_override":
      return `Used a saved merchant override from your earlier edits.`;
    case "manual":
      return `You set the merchant name manually.`;
    default: {
      const exhaustive: never = decision.suggestedSource;
      return exhaustive;
    }
  }
}

export function getCategoryDecisionExplanation(
  transaction: ParsedTransaction,
  categoryNameLookup?: (categoryId: string | null) => string | null
): string {
  const decision = getCategoryDecision(transaction);
  const finalCategoryName = categoryNameLookup?.(decision.finalCategoryId) || "this category";
  const suggestedCategoryName =
    categoryNameLookup?.(decision.suggestedCategoryId) || "the suggested category";

  if (decision.finalSource === "manual") {
    if (!decision.finalCategoryId) {
      return "You cleared the category for manual review.";
    }
    return `You set the category to ${finalCategoryName}.`;
  }

  if (decision.finalSource === "rule") {
    return `A rule assigned ${finalCategoryName}.`;
  }

  if (!decision.finalCategoryId) {
    switch (decision.suggestedSource) {
      case "ai":
        return "AI reviewed this row but did not find a confident category.";
      case "default":
        return "No source default could be applied, so this row still needs review.";
      case "none":
        return "No category suggestion is available yet.";
      default:
        return "This row still needs a category before import.";
    }
  }

  switch (decision.finalSource) {
    case "memory":
      return `Used your saved memory to place this in ${finalCategoryName}.`;
    case "ai":
      return `AI suggested ${finalCategoryName}.`;
    case "default":
      return `Used the import source default category ${finalCategoryName}.`;
    case "fallback":
      return `Used the fallback category ${finalCategoryName}.`;
    case "user":
      return `Used your saved category ${finalCategoryName}.`;
    case "user_override":
      return `Used your saved override category ${finalCategoryName}.`;
    case "none":
      return `No category suggestion is available for ${suggestedCategoryName}.`;
    default: {
      const exhaustive: never = decision.finalSource;
      return exhaustive;
    }
  }
}

function syncDerivedTransactionFields(transaction: ParsedTransaction): ParsedTransaction {
  const categoryDecision = getCategoryDecision(transaction);
  const finalCategoryId = categoryDecision.finalCategoryId ?? undefined;
  const finalSource =
    categoryDecision.finalSource === "none" ? undefined : categoryDecision.finalSource;
  const finalMerchantName =
    transaction.merchantDecision?.finalCleanedMerchant ||
    transaction.cleanedMerchant ||
    transaction.name;

  return {
    ...transaction,
    name: finalMerchantName,
    cleanedMerchant: finalMerchantName,
    categoryId: finalCategoryId,
    aiSuggestedCategoryId: categoryDecision.suggestedCategoryId ?? undefined,
    categorizationConfidence: categoryDecision.finalConfidence,
    categorizationTier: categoryDecision.finalTier,
    categorizationSource: finalSource,
  };
}

function createInitialCategoryDecision(
  cleanup: MerchantCleanupResult | undefined
): ImportCategoryDecision {
  const nestedCategorization = cleanup?.categorization;
  const suggestedCategoryId =
    nestedCategorization?.categoryId ?? cleanup?.categoryId ?? null;
  const suggestedSource =
    suggestedCategoryId
      ? normalizeDecisionSource(nestedCategorization?.source || cleanup?.source)
      : "none";
  const suggestedConfidence = clampConfidence(
    nestedCategorization?.confidence ?? cleanup?.confidence,
    DEFAULT_CATEGORY_CONFIDENCE
  );
  const suggestedTier = normalizeTier(
    nestedCategorization?.tier ?? cleanup?.tier,
    suggestedConfidence
  );

  return {
    suggestedCategoryId,
    finalCategoryId: suggestedCategoryId,
    suggestedSource,
    finalSource: suggestedCategoryId ? suggestedSource : "none",
    suggestedConfidence,
    finalConfidence: suggestedConfidence,
    suggestedTier,
    finalTier: suggestedTier,
    ruleApplied: false,
    manualOverride: false,
  };
}

function getMerchantDecision(transaction: ParsedTransaction): ImportMerchantDecision {
  const rawDescription = getRawDescription(transaction);
  const cleanedMerchant = transaction.cleanedMerchant || transaction.name;

  return (
    transaction.merchantDecision || {
      rawDescription,
      suggestedCleanedMerchant: cleanedMerchant,
      finalCleanedMerchant: cleanedMerchant,
      suggestedSource: "fallback",
      finalSource: "fallback",
      suggestedConfidence: DEFAULT_MERCHANT_CONFIDENCE,
      finalConfidence: DEFAULT_MERCHANT_CONFIDENCE,
      suggestedTier: "red",
      finalTier: "red",
    }
  );
}

function getCategoryDecision(transaction: ParsedTransaction): ImportCategoryDecision {
  return (
    transaction.categoryDecision || {
      suggestedCategoryId: transaction.categoryId ?? null,
      finalCategoryId: transaction.categoryId ?? null,
      suggestedSource: transaction.categoryId
        ? normalizeDecisionSource(transaction.categorizationSource)
        : "none",
      finalSource: transaction.categoryId
        ? normalizeDecisionSource(transaction.categorizationSource)
        : "none",
      suggestedConfidence: clampConfidence(
        transaction.categorizationConfidence,
        DEFAULT_CATEGORY_CONFIDENCE
      ),
      finalConfidence: clampConfidence(
        transaction.categorizationConfidence,
        DEFAULT_CATEGORY_CONFIDENCE
      ),
      suggestedTier: normalizeTier(
        transaction.categorizationTier,
        clampConfidence(transaction.categorizationConfidence, DEFAULT_CATEGORY_CONFIDENCE)
      ),
      finalTier: normalizeTier(
        transaction.categorizationTier,
        clampConfidence(transaction.categorizationConfidence, DEFAULT_CATEGORY_CONFIDENCE)
      ),
      ruleApplied: Boolean(transaction.ruleApplied),
      manualOverride: false,
    }
  );
}

function getRawDescription(transaction: ParsedTransaction): string {
  return transaction.rawDescription || transaction.name;
}

function clampConfidence(value: number | undefined, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(0, Math.min(1, value as number));
}

function normalizeTier(
  tier: ImportConfidenceTier | undefined,
  confidence: number
): ImportConfidenceTier {
  if (tier) {
    return tier;
  }
  if (confidence >= 0.8) {
    return "green";
  }
  if (confidence >= 0.5) {
    return "yellow";
  }
  return "red";
}

function normalizeMerchantSource(
  source: MerchantCleanupResult["source"] | "manual" | undefined
): ImportMerchantDecisionSource {
  if (!source) {
    return "fallback";
  }
  if (source === "memory" || source === "ai" || source === "fallback" || source === "user_override") {
    return source;
  }
  return "manual";
}

function normalizeDecisionSource(
  source: ParsedTransaction["categorizationSource"] | "none" | undefined
): ImportDecisionSource {
  if (!source) {
    return "none";
  }
  if (
    source === "memory" ||
    source === "ai" ||
    source === "rule" ||
    source === "default" ||
    source === "manual" ||
    source === "fallback" ||
    source === "user" ||
    source === "user_override"
  ) {
    return source;
  }
  return "none";
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function createCountRecord<T extends readonly string[]>(
  keys: T
): Record<T[number], number> {
  const counts = {} as Record<T[number], number>;

  for (const key of keys) {
    counts[key as T[number]] = 0;
  }

  return counts;
}
