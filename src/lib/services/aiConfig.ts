import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";

let googleProvider: ReturnType<typeof createGoogleGenerativeAI> | null = null;

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  return apiKey;
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL || "gemini-3-flash-preview";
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
  schema: TSchema;
  system?: string;
  maxOutputTokens?: number;
  temperature?: number;
  useGoogleSearchGrounding?: boolean;
}

interface TextGenerationOptions {
  prompt: string;
  system?: string;
  maxOutputTokens?: number;
  temperature?: number;
  useGoogleSearchGrounding?: boolean;
}

export async function generateStructuredObject<TSchema extends z.ZodTypeAny>(
  options: StructuredObjectOptions<TSchema>
): Promise<z.infer<TSchema>> {
  const googleProvider = getGoogleProvider();
  const result = await generateText({
    model: googleProvider(getGeminiModelName()),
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

  return options.schema.parse(result.output);
}

export async function generateModelText(options: TextGenerationOptions): Promise<string> {
  const googleProvider = getGoogleProvider();
  const result = await generateText({
    model: googleProvider(getGeminiModelName()),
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

  return result.text;
}
