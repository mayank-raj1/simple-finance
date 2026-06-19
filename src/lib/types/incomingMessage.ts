import { Timestamp } from "firebase/firestore";
import { z } from "zod";
import { ParsedTransaction } from "@/lib/types/import";

export const INCOMING_MESSAGE_STATUSES = [
  "queued",
  "processing",
  "awaiting_review",
  "failed_parse",
  "imported",
  "discarded",
] as const;

export type IncomingMessageStatus = (typeof INCOMING_MESSAGE_STATUSES)[number];

export const INCOMING_PARSE_STATUSES = ["parsed", "partial", "unparsed"] as const;
export type IncomingParseStatus = (typeof INCOMING_PARSE_STATUSES)[number];

export const INCOMING_REQUIRED_FIELDS = ["date", "merchant", "amount", "entryType"] as const;
export type IncomingRequiredField = (typeof INCOMING_REQUIRED_FIELDS)[number];

export interface IncomingMessageSettings {
  defaultImportSourceId: string | null;
  autoImportReady: boolean;
  activeTokenHash?: string | null;
  tokenCreatedAt?: Timestamp | null;
  tokenLastUsedAt?: Timestamp | null;
}

export interface IncomingFieldConfidence {
  date: number | null;
  merchant: number | null;
  amount: number | null;
  entryType: number | null;
}

export interface IncomingMessageParseResult {
  id: string;
  status: IncomingParseStatus;
  extracted: {
    dateIso: string | null;
    merchant: string | null;
    amountText: string | null;
    entryType: "debit" | "credit" | null;
  };
  fieldConfidence: IncomingFieldConfidence;
  missingFields: IncomingRequiredField[];
  notes: string[];
}

export interface IncomingMessageReviewItem extends ParsedTransaction {
  incomingMessageId: string;
  receivedAtIso: string | null;
  dateOnlyIso: string | null;
  parseStatus: IncomingParseStatus;
  fieldConfidence: IncomingFieldConfidence;
  importSourceId: string | null;
  importSourceName: string | null;
}

export interface IncomingMessageSummary {
  queued: number;
  processing: number;
  awaitingReview: number;
}

export interface IncomingMessageReviewResponse {
  items: Array<{
    incomingMessageId: string;
    receivedAtIso: string | null;
    dateOnlyIso: string | null;
    parseStatus: IncomingParseStatus;
    fieldConfidence: IncomingFieldConfidence;
    importSourceId: string | null;
    importSourceName: string | null;
    transaction: {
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
  }>;
  summary: IncomingMessageSummary;
}

export interface IncomingMessageSettingsResponse {
  defaultImportSourceId: string | null;
  autoImportReady: boolean;
  hasActiveToken: boolean;
  tokenCreatedAtIso: string | null;
  tokenLastUsedAtIso: string | null;
}

export interface IncomingMessageProcessResponse {
  processedCount: number;
  claimedCount: number;
  autoImportedCount: number;
  shouldRedirectToReview: boolean;
  summary: IncomingMessageSummary;
}

export interface IncomingMessageCommitTransactionInput {
  incomingMessageId: string;
  transaction: {
    id: string;
    name: string;
    rawDescription?: string;
    cleanedMerchant?: string;
    amount: number;
    type: "income" | "expense";
    categoryId?: string;
    tagIds?: string[];
    notes?: string;
    selected: boolean;
    dateIso: string;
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
    merchantDecision?: ParsedTransaction["merchantDecision"];
    categoryDecision?: ParsedTransaction["categoryDecision"];
  };
}

export const incomingMessagePostRequestSchema = z.object({
  token: z.string().trim().min(1),
  message: z.string().trim().min(1).max(4000),
});

export const incomingMessageProcessRequestSchema = z.object({
  timezone: z.string().trim().min(1).max(100),
});

export const incomingMessageSettingsUpdateSchema = z.object({
  defaultImportSourceId: z.string().nullable(),
  autoImportReady: z.boolean().default(false),
});

export const incomingMessageCommitRequestSchema = z.object({
  transactions: z.array(
    z.object({
      incomingMessageId: z.string().min(1),
      transaction: z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        rawDescription: z.string().optional(),
        cleanedMerchant: z.string().optional(),
        amount: z.number().int(),
        type: z.enum(["income", "expense"]),
        categoryId: z.string().optional(),
        tagIds: z.array(z.string()).optional(),
        notes: z.string().optional(),
        selected: z.boolean(),
        dateIso: z.string().datetime(),
        categorizationConfidence: z.number().min(0).max(1).optional(),
        categorizationTier: z.enum(["green", "yellow", "red"]).optional(),
        categorizationSource: z
          .enum([
            "memory",
            "ai",
            "rule",
            "default",
            "manual",
            "fallback",
            "user",
            "user_override",
          ])
          .optional(),
        merchantDecision: z.any().optional(),
        categoryDecision: z.any().optional(),
      }),
    })
  ),
});

export const incomingMessageDiscardRequestSchema = z.object({
  incomingMessageIds: z.array(z.string().min(1)).min(1),
});

export const incomingMessageBatchParseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string().min(1),
      status: z.enum(INCOMING_PARSE_STATUSES),
      extracted: z.object({
        dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
        merchant: z.string().trim().min(1).nullable(),
        amountText: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable(),
        entryType: z.enum(["debit", "credit"]).nullable(),
      }),
      fieldConfidence: z.object({
        date: z.number().min(0).max(1).nullable(),
        merchant: z.number().min(0).max(1).nullable(),
        amount: z.number().min(0).max(1).nullable(),
        entryType: z.number().min(0).max(1).nullable(),
      }),
      missingFields: z.array(z.enum(INCOMING_REQUIRED_FIELDS)).default([]),
      notes: z.array(z.string()).max(3).default([]),
    })
  ),
});
