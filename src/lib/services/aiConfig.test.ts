import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const { generateContent, GoogleGenAI } = vi.hoisted(() => ({
  generateContent: vi.fn(),
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent,
    },
  })),
}));

vi.mock("server-only", () => ({}));
vi.mock("@google/genai", () => ({
  GoogleGenAI,
}));

import {
  generateModelText,
  generateStructuredObject,
  getGeminiModelName,
} from "@/lib/services/aiConfig";

describe("aiConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_MODEL;
  });

  it("defaults to Gemini's cost-efficient structured output model", () => {
    expect(getGeminiModelName()).toBe("gemini-3.1-flash-lite");
  });

  it("uses the official Gemini SDK JSON schema response config", async () => {
    generateContent.mockResolvedValueOnce({ text: '{"merchant":"Starbucks","confidence":0.91}' });

    const result = await generateStructuredObject({
      prompt: "Normalize STARBUCKS 123",
      schema: z.object({
        merchant: z.string(),
        confidence: z.number(),
      }),
      temperature: 0,
      useGoogleSearchGrounding: true,
    });

    expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: "test-key" });
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-3.1-flash-lite",
        contents: "Normalize STARBUCKS 123",
        config: expect.objectContaining({
          responseMimeType: "application/json",
          responseJsonSchema: expect.objectContaining({ type: "object" }),
          tools: [{ googleSearch: {} }],
          temperature: 0,
        }),
      })
    );
    expect(result).toEqual({ merchant: "Starbucks", confidence: 0.91 });
  });

  it("trims text responses", async () => {
    generateContent.mockResolvedValueOnce({ text: "  Budget looks healthy.  " });

    await expect(generateModelText({ prompt: "How am I doing?" })).resolves.toBe("Budget looks healthy.");
  });
});
