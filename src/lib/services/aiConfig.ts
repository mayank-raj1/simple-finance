import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { logEvent } from "@/lib/services/server/loggingService";
import { z } from "zod";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const MAX_DIAGNOSTIC_LENGTH = 1000;

let googleProvider: ReturnType<typeof createGoogleGenerativeAI> | null = null;

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  return apiKey;
}

function normalizeOptionalEnv(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  if (!normalized || normalized === "undefined" || normalized === "null") return undefined;
  return normalized;
}

export function getGeminiModelName(): string {
  return normalizeOptionalEnv(process.env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL;
}

function truncateDiagnostic(value: string): string {
  return value.length > MAX_DIAGNOSTIC_LENGTH ? `${value.slice(0, MAX_DIAGNOSTIC_LENGTH)}...` : value;
}

function redactDiagnostic(value: string): string {
  const apiKey = process.env.GEMINI_API_KEY;
  const withoutConfiguredKey = apiKey ? value.split(apiKey).join("[redacted-api-key]") : value;

  return withoutConfiguredKey
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted-google-api-key]")
    .replace(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g, "[redacted-private-key]");
}

function getErrorProperty(error: unknown, property: string): unknown {
  if (!error || typeof error !== "object") return undefined;
  return (error as Record<string, unknown>)[property];
}

function getDiagnosticString(error: unknown, property: string): string | undefined {
  const value = getErrorProperty(error, property);
  if (typeof value === "string" && value.trim()) {
    return truncateDiagnostic(redactDiagnostic(value));
  }
  return undefined;
}

function getDiagnosticNumber(error: unknown, property: string): number | undefined {
  const value = getErrorProperty(error, property);
  return typeof value === "number" ? value : undefined;
}

function getModelFailureMetadata(input: {
  modelName: string;
  structured: boolean;
  googleSearchGrounding: boolean;
  error: unknown;
}): Record<string, unknown> {
  const statusCode = getDiagnosticNumber(input.error, "statusCode") ?? getDiagnosticNumber(input.error, "status");
  const errorName = input.error instanceof Error ? input.error.name : getDiagnosticString(input.error, "name");
  const errorMessage =
    input.error instanceof Error
      ? truncateDiagnostic(redactDiagnostic(input.error.message))
      : getDiagnosticString(input.error, "message");

  return {
    modelName: input.modelName,
    structured: input.structured,
    googleSearchGrounding: input.googleSearchGrounding,
    statusCode,
    providerErrorName: errorName,
    errorMessage,
    responseBody: getDiagnosticString(input.error, "responseBody"),
    responseHeaders: getDiagnosticString(input.error, "responseHeaders"),
  };
}

function getGoogleProvider() {
  if (!googleProvider) {
    googleProvider = createGoogleGenerativeAI({
      apiKey: getGeminiApiKey(),
    });
  }

  return googleProvider;
}

export function getGeminiModel() {
  return getGoogleProvider()(getGeminiModelName());
}

interface StructuredObjectOptions<TSchema extends z.ZodTypeAny> {
  prompt: string;
  operation?: string;
  userId?: string;
  schema: TSchema;
  system?: string;
  maxOutputTokens?: number;
  temperature?: number;
  useGoogleSearchGrounding?: boolean;
}

interface TextGenerationOptions {
  prompt: string;
  operation?: string;
  userId?: string;
  system?: string;
  maxOutputTokens?: number;
  temperature?: number;
  useGoogleSearchGrounding?: boolean;
}

export async function generateStructuredObject<TSchema extends z.ZodTypeAny>(
  options: StructuredObjectOptions<TSchema>
): Promise<z.infer<TSchema>> {
  const googleProvider = getGoogleProvider();
  const modelName = getGeminiModelName();
  const operation = options.operation || "generateStructuredObject";
  const startedAt = Date.now();

  try {
    const result = await generateText({
      model: googleProvider(modelName),
      prompt: options.prompt,
      system: options.system,
      maxOutputTokens: options.maxOutputTokens,
      temperature: options.temperature,
      maxRetries: 2,
      tools: options.useGoogleSearchGrounding
        ? {
            google_search: googleProvider.tools.googleSearch({}),
          }
        : undefined,
      output: Output.object({
        schema: options.schema,
      }),
    });

    const parsed = options.schema.parse(result.output);
    logEvent({
      severity: "info",
      source: "model",
      event: "model.success",
      message: `${operation} completed`,
      userId: options.userId,
      operation,
      durationMs: Date.now() - startedAt,
      metadata: { modelName, structured: true, googleSearchGrounding: Boolean(options.useGoogleSearchGrounding) },
    });
    return parsed;
  } catch (error) {
    logEvent({
      severity: "error",
      source: "model",
      event: "model.failure",
      message: `${operation} failed`,
      userId: options.userId,
      operation,
      durationMs: Date.now() - startedAt,
      metadata: getModelFailureMetadata({
        modelName,
        structured: true,
        googleSearchGrounding: Boolean(options.useGoogleSearchGrounding),
        error,
      }),
      error,
    });
    throw error;
  }
}

export async function generateModelText(options: TextGenerationOptions): Promise<string> {
  const googleProvider = getGoogleProvider();
  const modelName = getGeminiModelName();
  const operation = options.operation || "generateModelText";
  const startedAt = Date.now();

  try {
    const result = await generateText({
      model: googleProvider(modelName),
      prompt: options.prompt,
      system: options.system,
      maxOutputTokens: options.maxOutputTokens,
      temperature: options.temperature,
      maxRetries: 2,
      tools: options.useGoogleSearchGrounding
        ? {
            google_search: googleProvider.tools.googleSearch({}),
          }
        : undefined,
    });

    logEvent({
      severity: "info",
      source: "model",
      event: "model.success",
      message: `${operation} completed`,
      userId: options.userId,
      operation,
      durationMs: Date.now() - startedAt,
      metadata: { modelName, structured: false, googleSearchGrounding: Boolean(options.useGoogleSearchGrounding) },
    });
    return result.text;
  } catch (error) {
    logEvent({
      severity: "error",
      source: "model",
      event: "model.failure",
      message: `${operation} failed`,
      userId: options.userId,
      operation,
      durationMs: Date.now() - startedAt,
      metadata: getModelFailureMetadata({
        modelName,
        structured: false,
        googleSearchGrounding: Boolean(options.useGoogleSearchGrounding),
        error,
      }),
      error,
    });
    throw error;
  }
}
