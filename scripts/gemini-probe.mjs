import fs from "node:fs";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const MAX_DIAGNOSTIC_LENGTH = 1000;

function parseEnvFile(path) {
  if (!fs.existsSync(path)) return {};

  return Object.fromEntries(
    fs
      .readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separatorIndex = line.indexOf("=");
        if (separatorIndex === -1) return null;

        const key = line.slice(0, separatorIndex).trim();
        const rawValue = line.slice(separatorIndex + 1).trim();
        const value =
          (rawValue.startsWith('"') && rawValue.endsWith('"')) ||
          (rawValue.startsWith("'") && rawValue.endsWith("'"))
            ? rawValue.slice(1, -1)
            : rawValue;

        return [key, value];
      })
      .filter(Boolean)
  );
}

function truncateDiagnostic(value) {
  return value.length > MAX_DIAGNOSTIC_LENGTH ? `${value.slice(0, MAX_DIAGNOSTIC_LENGTH)}...` : value;
}

function redactDiagnostic(value, apiKey) {
  const withoutConfiguredKey = apiKey ? value.split(apiKey).join("[redacted-api-key]") : value;

  return withoutConfiguredKey
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted-google-api-key]")
    .replace(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g, "[redacted-private-key]");
}

function diagnosticString(value, apiKey) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return truncateDiagnostic(redactDiagnostic(value, apiKey));
}

function serializeError(error, apiKey) {
  if (!error || typeof error !== "object") {
    return { message: diagnosticString(String(error), apiKey) };
  }

  return {
    name: error.name,
    statusCode: error.statusCode ?? error.status,
    message: diagnosticString(error.message, apiKey),
    responseBody: diagnosticString(error.responseBody, apiKey),
  };
}

function normalizeOptionalEnv(value) {
  const normalized = value?.trim();
  if (!normalized || normalized === "undefined" || normalized === "null") return undefined;
  return normalized;
}

async function probe(label, modelName, callback) {
  const startedAt = Date.now();

  try {
    const result = await callback();
    console.log(
      JSON.stringify({
        ok: true,
        label,
        model: modelName,
        durationMs: Date.now() - startedAt,
        ...result,
      })
    );
    return true;
  } catch (error) {
    console.log(
      JSON.stringify({
        ok: false,
        label,
        model: modelName,
        durationMs: Date.now() - startedAt,
        error: serializeError(error, process.env.GEMINI_API_KEY),
      })
    );
    return false;
  }
}

const localEnv = parseEnvFile(".env.local");
process.env.GEMINI_API_KEY = normalizeOptionalEnv(process.env.GEMINI_API_KEY) || localEnv.GEMINI_API_KEY;
process.env.GEMINI_MODEL = normalizeOptionalEnv(process.env.GEMINI_MODEL) || localEnv.GEMINI_MODEL;

const apiKey = normalizeOptionalEnv(process.env.GEMINI_API_KEY);
const modelName = normalizeOptionalEnv(process.env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL;

if (!apiKey) {
  console.error(
    JSON.stringify({
      ok: false,
      label: "configuration",
      model: modelName,
      error: { message: "GEMINI_API_KEY is missing from the environment or .env.local." },
    })
  );
  process.exit(1);
}

const googleProvider = createGoogleGenerativeAI({ apiKey });

const textOk = await probe("text", modelName, async () => {
  const result = await generateText({
    model: googleProvider(modelName),
    prompt: "Reply with a short health-check message.",
    maxOutputTokens: 128,
    temperature: 0,
    maxRetries: 0,
  });

  return { textLength: result.text.trim().length };
});

const structuredSchema = z.object({
  status: z.literal("gemini-ok"),
});

const structuredOk = await probe("structured", modelName, async () => {
  const result = await generateText({
    model: googleProvider(modelName),
    prompt: "Return JSON with status equal to gemini-ok.",
    temperature: 0,
    maxRetries: 0,
    output: Output.object({ schema: structuredSchema }),
  });

  return { output: structuredSchema.parse(result.output) };
});

if (!textOk || !structuredOk) {
  process.exit(1);
}
