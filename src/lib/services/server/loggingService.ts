import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";

export type LogSeverity = "debug" | "info" | "warn" | "error";
export type LogEventSource = "api" | "model" | "system";

export interface LogEventInput {
  severity: LogSeverity;
  source: LogEventSource;
  event: string;
  message: string;
  userId?: string;
  operation?: string;
  durationMs?: number;
  metadata?: Record<string, unknown>;
  error?: unknown;
}

const LOG_COLLECTION = "eventLogs";
const MAX_STRING_LENGTH = 2000;
const MAX_STACK_LENGTH = 4000;

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}

function sanitizeValue(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string") return truncate(value, MAX_STRING_LENGTH);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(sanitizeValue).filter((item) => item !== undefined);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([key, entry]) => [key, sanitizeValue(entry)] as const)
        .filter(([, entry]) => entry !== undefined)
    );
  }
  return String(value);
}

function serializeError(error: unknown): Record<string, unknown> | undefined {
  if (!error) return undefined;
  if (error instanceof Error) {
    return {
      name: error.name,
      message: truncate(error.message, MAX_STRING_LENGTH),
      stack: error.stack ? truncate(error.stack, MAX_STACK_LENGTH) : undefined,
      cause: sanitizeValue(error.cause),
    };
  }

  return { message: truncate(String(error), MAX_STRING_LENGTH), raw: sanitizeValue(error) };
}

function omitUndefinedValues(
  value: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined)
  );
}

export function buildLogEvent(input: LogEventInput): Record<string, unknown> {
  return omitUndefinedValues({
    createdAt: FieldValue.serverTimestamp(),
    severity: input.severity,
    source: input.source,
    event: input.event,
    message: truncate(input.message, MAX_STRING_LENGTH),
    userId: input.userId,
    operation: input.operation,
    durationMs: input.durationMs,
    metadata: sanitizeValue(input.metadata),
    error: serializeError(input.error),
  });
}

export async function writeLogEvent(input: LogEventInput): Promise<void> {
  await adminDb().collection(LOG_COLLECTION).add(buildLogEvent(input));
}

export function logEvent(input: LogEventInput): void {
  void writeLogEvent(input).catch((error) => {
    console.error("Failed to write application log event", error);
  });
}

export function logApiFailure(input: {
  route: string;
  method: string;
  error: unknown;
  userId?: string;
  status?: number;
  durationMs?: number;
  metadata?: Record<string, unknown>;
}): void {
  logEvent({
    severity: "error",
    source: "api",
    event: "api.failure",
    message: `${input.method} ${input.route} failed`,
    userId: input.userId,
    operation: input.route,
    durationMs: input.durationMs,
    metadata: { method: input.method, status: input.status, ...input.metadata },
    error: input.error,
  });
}
