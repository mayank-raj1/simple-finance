import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createGoogleGenerativeAI, generateText, logEvent } = vi.hoisted(() => ({
  createGoogleGenerativeAI: vi.fn(),
  generateText: vi.fn(),
  logEvent: vi.fn(),
}));

vi.mock("@ai-sdk/google", () => ({
  createGoogleGenerativeAI,
}));

vi.mock("ai", () => ({
  generateText,
  Output: {
    object: vi.fn((input: unknown) => input),
  },
}));

vi.mock("@/lib/services/server/loggingService", () => ({
  logEvent,
}));

import {
  generateModelText,
  getGeminiModelName,
} from "@/lib/services/aiConfig";

describe("aiConfig", () => {
  const originalGeminiApiKey = process.env.GEMINI_API_KEY;
  const originalGeminiModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "AIzaTestKeyShouldBeRedacted1234567890";
    delete process.env.GEMINI_MODEL;
    vi.clearAllMocks();

    const provider = vi.fn((modelName: string) => ({ modelName }));
    Object.assign(provider, {
      tools: {
        googleSearch: vi.fn(() => ({})),
      },
    });
    createGoogleGenerativeAI.mockReturnValue(provider);
  });

  afterEach(() => {
    if (originalGeminiApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiApiKey;
    }

    if (originalGeminiModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalGeminiModel;
    }
  });

  it("defaults to the current Gemini Flash model", () => {
    delete process.env.GEMINI_MODEL;

    expect(getGeminiModelName()).toBe("gemini-3.5-flash");
  });

  it("uses GEMINI_MODEL when configured", () => {
    process.env.GEMINI_MODEL = "gemini-custom-model";

    expect(getGeminiModelName()).toBe("gemini-custom-model");
  });

  it("ignores placeholder GEMINI_MODEL values", () => {
    process.env.GEMINI_MODEL = "undefined";

    expect(getGeminiModelName()).toBe("gemini-3.5-flash");
  });

  it("logs redacted API diagnostics when text generation fails", async () => {
    process.env.GEMINI_MODEL = "gemini-test-model";
    const apiKey = process.env.GEMINI_API_KEY!;
    const error = Object.assign(new Error(`Gemini failed for ${apiKey}`), {
      name: "AI_APICallError",
      statusCode: 503,
      responseBody: `{"error":"backend unavailable","key":"${apiKey}"}`,
    });

    generateText.mockRejectedValueOnce(error);

    await expect(
      generateModelText({
        prompt: "health check",
        operation: "gemini.probe",
      })
    ).rejects.toThrow("Gemini failed");

    expect(logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: "error",
        source: "model",
        event: "model.failure",
        operation: "gemini.probe",
        metadata: expect.objectContaining({
          modelName: "gemini-test-model",
          structured: false,
          statusCode: 503,
          providerErrorName: "AI_APICallError",
          errorMessage: expect.not.stringContaining(apiKey),
          responseBody: expect.not.stringContaining(apiKey),
        }),
      })
    );
  });
});
