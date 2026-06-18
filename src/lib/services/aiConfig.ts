import "server-only";

import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";
import { z } from "zod";

let geminiClient: GoogleGenAI | null = null;

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  return apiKey;
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
}

function getGeminiClient() {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: getGeminiApiKey(),
    });
  }

  return geminiClient;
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
  const text = await generateContentText({
    prompt: options.prompt,
    system: options.system,
    maxOutputTokens: options.maxOutputTokens,
    temperature: options.temperature,
    useGoogleSearchGrounding: options.useGoogleSearchGrounding,
    responseJsonSchema: z.toJSONSchema(options.schema),
    responseMimeType: "application/json",
  });

  return options.schema.parse(JSON.parse(text));
}

export async function generateModelText(options: TextGenerationOptions): Promise<string> {
  return generateContentText(options);
}

async function generateContentText(
  options: TextGenerationOptions & {
    responseMimeType?: string;
    responseJsonSchema?: unknown;
  }
): Promise<string> {
  const client = getGeminiClient();
  const config: GenerateContentConfig = {
    systemInstruction: options.system,
    maxOutputTokens: options.maxOutputTokens,
    temperature: options.temperature,
    responseMimeType: options.responseMimeType,
    responseJsonSchema: options.responseJsonSchema,
    tools: options.useGoogleSearchGrounding ? [{ googleSearch: {} }] : undefined,
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: options.prompt,
        config,
      });
      const text = response.text?.trim();
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }
      return text;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}
