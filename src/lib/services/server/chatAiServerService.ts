import "server-only";

import { z } from "zod";
import {
  generateModelText,
  generateStructuredObject,
} from "@/lib/services/aiConfig";
import { addChatMessageServer } from "./chatServerService";
import { getAllMonthlyIncomesServer } from "./incomeServerService";
import { getTransactionsServer } from "./transactionServerService";

function formatMoney(amountInCents: number): string {
  return (amountInCents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function toDateSafe(value: unknown): Date | null {
  if (value && typeof value === "object" && "toDate" in (value as Record<string, unknown>)) {
    const fn = (value as { toDate: () => Date }).toDate;
    try {
      return fn.call(value);
    } catch {
      return null;
    }
  }
  return null;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getSystemPrompt(): string {
  return `You are a helpful financial assistant for a personal finance app.
You have access to the user's income and transaction data.
Be concise, helpful, and give specific numbers when asked.
Format currency as $X,XXX.XX.
If you don't have enough data to answer, say so politely.
Do not use emojis in your responses.
Provide actionable insights and suggestions when appropriate.`;
}

async function buildFinancialContext(userId: string): Promise<string> {
  const [incomes, transactions] = await Promise.all([
    getAllMonthlyIncomesServer(userId),
    getTransactionsServer(userId, {}, 100),
  ]);

  const latestIncome = incomes.length > 0 ? incomes.slice().sort((a, b) => b.id.localeCompare(a.id))[0] : null;

  const recentIncome = transactions
    .filter((t) => t.type === "income" && !t.excluded)
    .reduce((sum, t) => sum + t.amount, 0);

  const recentExpenses = transactions
    .filter((t) => t.type === "expense" && !t.excluded)
    .reduce((sum, t) => sum + t.amount, 0);

  const categoryTotals = new Map<string, number>();
  transactions
    .filter((t) => t.type === "expense" && t.categoryName && !t.excluded)
    .forEach((t) => {
      const current = categoryTotals.get(t.categoryName!) || 0;
      categoryTotals.set(t.categoryName!, current + t.amount);
    });

  const topCategories = Array.from(categoryTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount]) => `  - ${name}: $${formatMoney(amount)}`)
    .join("\n");

  const incomeList = incomes
    .slice()
    .sort((a, b) => b.id.localeCompare(a.id))
    .slice(0, 6)
    .map((i) => `  - ${i.id}: $${formatMoney(i.amount)}`)
    .join("\n");

  const recentTransactionsList = transactions
    .slice(0, 10)
    .map((t) => {
      const date = toDateSafe(t.date);
      const displayDate = date ? formatDate(date) : "Unknown date";
      return `  - ${displayDate}: ${t.name} - $${formatMoney(t.amount)} [${t.type}]${t.categoryName ? ` (${t.categoryName})` : ""}`;
    })
    .join("\n");

  return `
Financial Context:

Summary:
- Monthly Income (${latestIncome?.id || "not set"}): $${latestIncome ? formatMoney(latestIncome.amount) : "0.00"}
- Recent Income (last ${transactions.length} transactions): $${formatMoney(recentIncome)}
- Recent Expenses (last ${transactions.length} transactions): $${formatMoney(recentExpenses)}
- Remaining: $${formatMoney(recentIncome - recentExpenses)}

Monthly Income History:
${incomeList || "  No income records"}

Top Spending Categories:
${topCategories || "  No categorized expenses"}

Recent Transactions (last 10):
${recentTransactionsList || "  No recent transactions"}
`.trim();
}

const chatTitleSchema = z.object({
  title: z.string().trim().min(1).max(50),
});

export async function sendChatMessageServer(
  userId: string,
  chatId: string,
  userMessage: string
): Promise<string> {
  await addChatMessageServer(userId, chatId, "user", userMessage);

  const context = await buildFinancialContext(userId);
  const response = (await generateModelText({
    system: getSystemPrompt(),
    prompt: `${context}\n\nUser question: ${userMessage}`,
    operation: "chat.response",
    userId,
  })).trim();
  await addChatMessageServer(userId, chatId, "assistant", response);
  return response;
}

export async function generateChatTitleServer(firstMessage: string): Promise<string> {
  const prompt = `Generate a short, concise title (3-5 words max) for a financial chat conversation that starts with this message:

"${firstMessage}"

Return ONLY the title, nothing else. No quotes, no explanation.
Examples:
- "Monthly Budget Review"
- "Spending Analysis"
- "Savings Goals"
- "Income Overview"`;

  try {
    const { title } = await generateStructuredObject({
      prompt,
      schema: chatTitleSchema,
      operation: "chat.title",
    });
    const cleanTitle = title.replace(/^["']|["']$/g, "");
    if (cleanTitle.length > 50) return `${cleanTitle.slice(0, 47)}...`;
    return cleanTitle || "New Chat";
  } catch (error) {
    console.error("Error generating chat title:", error);
    return "New Chat";
  }
}
