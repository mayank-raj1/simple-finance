import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  generateModelText,
  generateStructuredObject,
  addChatMessageServer,
  getAllMonthlyIncomesServer,
  getTransactionsServer,
} = vi.hoisted(() => ({
  generateModelText: vi.fn(),
  generateStructuredObject: vi.fn(),
  addChatMessageServer: vi.fn(),
  getAllMonthlyIncomesServer: vi.fn(),
  getTransactionsServer: vi.fn(),
}));

vi.mock("@/lib/services/aiConfig", () => ({
  generateModelText,
  generateStructuredObject,
}));

vi.mock("@/lib/services/server/chatServerService", () => ({
  addChatMessageServer,
}));

vi.mock("@/lib/services/server/incomeServerService", () => ({
  getAllMonthlyIncomesServer,
}));

vi.mock("@/lib/services/server/transactionServerService", () => ({
  getTransactionsServer,
}));

import {
  generateChatTitleServer,
  sendChatMessageServer,
} from "@/lib/services/server/chatAiServerService";

describe("chatAiServerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAllMonthlyIncomesServer.mockResolvedValue([]);
    getTransactionsServer.mockResolvedValue([]);
    addChatMessageServer.mockResolvedValue(undefined);
  });

  it("uses text generation for chat responses and persists both messages", async () => {
    generateModelText.mockResolvedValue("You spent $0.00 this month.");

    const response = await sendChatMessageServer("user-1", "chat-1", "How much did I spend?");

    expect(response).toBe("You spent $0.00 this month.");
    expect(generateModelText).toHaveBeenCalledTimes(1);
    expect(addChatMessageServer).toHaveBeenNthCalledWith(
      1,
      "user-1",
      "chat-1",
      "user",
      "How much did I spend?"
    );
    expect(addChatMessageServer).toHaveBeenNthCalledWith(
      2,
      "user-1",
      "chat-1",
      "assistant",
      "You spent $0.00 this month."
    );
  });

  it("sanitizes a structured chat title result", async () => {
    generateStructuredObject.mockResolvedValue({
      title: "\"Monthly Budget Review\"",
    });

    const title = await generateChatTitleServer("Can you summarize my budget?");

    expect(title).toBe("Monthly Budget Review");
  });
});
