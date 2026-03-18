import { isFuture } from "date-fns";
import { ParsedTransaction, ParsedTransactionReviewIssue } from "@/lib/types/import";

export function validateParsedTransactionReview(
  transaction: Partial<ParsedTransaction>
): ParsedTransactionReviewIssue[] {
  const issues: ParsedTransactionReviewIssue[] = [];

  if (!transaction.cleanedMerchant?.trim() && !transaction.name?.trim()) {
    issues.push({
      field: "merchant",
      message: "Merchant is required before import.",
      severity: "error",
    });
  }

  if (!(transaction.date instanceof Date) || Number.isNaN(transaction.date.getTime())) {
    issues.push({
      field: "date",
      message: "A valid date is required before import.",
      severity: "error",
    });
  } else if (isFuture(transaction.date)) {
    issues.push({
      field: "date",
      message: "Date is in the future.",
      severity: "warning",
    });
  }

  if (!Number.isFinite(transaction.amount)) {
    issues.push({
      field: "amount",
      message: "Amount is required before import.",
      severity: "error",
    });
  } else if (Math.round(Math.abs(transaction.amount as number)) === 0) {
    issues.push({
      field: "amount",
      message: "Amount must be greater than zero.",
      severity: "error",
    });
  }

  if (transaction.type !== "income" && transaction.type !== "expense") {
    issues.push({
      field: "type",
      message: "Transaction type is required before import.",
      severity: "error",
    });
  }

  return issues;
}

export function hasBlockingParsedTransactionIssues(
  issues: ParsedTransactionReviewIssue[] | undefined
): boolean {
  return (issues || []).some((issue) => issue.severity === "error");
}

export function mergeParsedTransactionReviewIssues(
  existingIssues: ParsedTransactionReviewIssue[] | undefined,
  transaction: Partial<ParsedTransaction>
): ParsedTransactionReviewIssue[] {
  const persistentIssues = (existingIssues || []).filter((issue) => issue.field === "notes");
  const validationIssues = validateParsedTransactionReview(transaction);

  const deduped = new Map<string, ParsedTransactionReviewIssue>();
  [...persistentIssues, ...validationIssues].forEach((issue) => {
    deduped.set(`${issue.field}:${issue.message}:${issue.severity}`, issue);
  });

  return Array.from(deduped.values());
}
