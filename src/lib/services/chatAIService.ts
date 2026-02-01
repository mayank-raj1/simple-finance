import { getModel } from "./geminiService";
import { getAccounts } from "./accountService";
import { getTransactions } from "./transactionService";
import { addMessage } from "./chatService";
import { Account } from "../types/account";
import { Transaction } from "../types/transaction";

/**
 * Send a chat message and get AI response with financial context
 */
export async function sendChatMessage(
  userId: string,
  chatId: string,
  userMessage: string
): Promise<string> {
  // 1. Add user message to Firestore
  await addMessage(userId, chatId, "user", userMessage);

  // 2. Fetch financial context
  const accounts = await getAccounts(userId);
  const transactions = await getTransactions(userId, {}, 100);

  // 3. Build context prompt
  const context = buildFinancialContext(accounts, transactions);

  // 4. Call Gemini with context + user message
  const model = getModel();
  const result = await model.generateContent([
    { text: getSystemPrompt() },
    { text: context },
    { text: `User question: ${userMessage}` },
  ]);

  const response = result.response.text();

  // 5. Save assistant response
  await addMessage(userId, chatId, "assistant", response);

  return response;
}

/**
 * Get the system prompt for the financial assistant
 */
function getSystemPrompt(): string {
  return `You are a helpful financial assistant for a personal finance app.
You have access to the user's accounts, transactions, and financial data.
Be concise, helpful, and give specific numbers when asked.
Format currency as $X,XXX.XX.
If you don't have enough data to answer, say so politely.
Do not use emojis in your responses.
Provide actionable insights and suggestions when appropriate.`;
}

/**
 * Build a text summary of the user's financial data
 */
function buildFinancialContext(
  accounts: Account[],
  transactions: Transaction[]
): string {
  // Calculate totals
  const totalAssets = accounts
    .filter((a) => a.classification === "asset" && a.status === "active")
    .reduce((sum, a) => sum + a.balance, 0);

  const totalLiabilities = accounts
    .filter((a) => a.classification === "liability" && a.status === "active")
    .reduce((sum, a) => sum + a.balance, 0);

  const netWorth = totalAssets - totalLiabilities;

  // Calculate transaction totals
  const recentIncome = transactions
    .filter((t) => t.amount < 0 && !t.excluded)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  const recentExpenses = transactions
    .filter((t) => t.amount > 0 && !t.excluded)
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate category breakdown
  const categoryTotals = new Map<string, number>();
  transactions
    .filter((t) => t.amount > 0 && t.categoryName && !t.excluded)
    .forEach((t) => {
      const current = categoryTotals.get(t.categoryName!) || 0;
      categoryTotals.set(t.categoryName!, current + t.amount);
    });

  const topCategories = Array.from(categoryTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount]) => `  - ${name}: $${formatMoney(amount)}`)
    .join("\n");

  // Build account list
  const accountsList = accounts
    .filter((a) => a.status === "active")
    .map(
      (a) =>
        `  - ${a.name} (${a.type}): $${formatMoney(a.balance)} ${
          a.classification === "liability" ? "[liability]" : "[asset]"
        }`
    )
    .join("\n");

  // Build recent transactions
  const recentTransactionsList = transactions
    .slice(0, 10)
    .map(
      (t) =>
        `  - ${formatDate(t.date.toDate())}: ${t.name} - $${formatMoney(Math.abs(t.amount))} ${
          t.amount < 0 ? "[income]" : "[expense]"
        }${t.categoryName ? ` (${t.categoryName})` : ""}`
    )
    .join("\n");

  return `
Financial Context:

Summary:
- Net Worth: $${formatMoney(netWorth)}
- Total Assets: $${formatMoney(totalAssets)}
- Total Liabilities: $${formatMoney(totalLiabilities)}
- Recent Income (last ${transactions.length} transactions): $${formatMoney(recentIncome)}
- Recent Expenses (last ${transactions.length} transactions): $${formatMoney(recentExpenses)}

Accounts (${accounts.filter((a) => a.status === "active").length} active):
${accountsList || "  No accounts"}

Top Spending Categories:
${topCategories || "  No categorized expenses"}

Recent Transactions (last 10):
${recentTransactionsList || "  No recent transactions"}
`.trim();
}

/**
 * Generate a short title for a chat based on the first message
 */
export async function generateChatTitle(firstMessage: string): Promise<string> {
  try {
    const prompt = `Generate a short, concise title (3-5 words max) for a financial chat conversation that starts with this message:

"${firstMessage}"

Return ONLY the title, nothing else. No quotes, no explanation.
Examples:
- "Monthly Budget Review"
- "Spending Analysis"
- "Savings Goals"
- "Account Overview"`;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const title = result.response.text().trim();

    // Remove quotes if present
    const cleanTitle = title.replace(/^["']|["']$/g, "");

    // Limit length
    if (cleanTitle.length > 50) {
      return cleanTitle.substring(0, 47) + "...";
    }

    return cleanTitle || "New Chat";
  } catch (error) {
    console.error("Error generating chat title:", error);
    return "New Chat";
  }
}

/**
 * Format money amount (in cents) to display format
 */
function formatMoney(amountInCents: number): string {
  return (amountInCents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Format date to short format
 */
function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
