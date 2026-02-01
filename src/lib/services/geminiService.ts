import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import { Category } from "../types/category";
import { Transaction } from "../types/transaction";

// Type for parsed transactions during import
export interface ParsedTransaction {
  id: string;
  description: string;
  amount: number;
  date: Date;
  categoryId?: string;
}

// Lazy initialization to avoid build-time errors
let genAI: GoogleGenerativeAI | null = null;
let model: GenerativeModel | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (!genAI) {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Gemini API key is not configured");
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

export function getModel(): GenerativeModel {
  if (!model) {
    model = getGenAI().getGenerativeModel({ model: "gemini-1.5-flash" });
  }
  return model;
}

/**
 * Categorize a single transaction using AI
 * @param description - The transaction description
 * @param categories - Available categories
 * @returns Category ID or null if uncertain
 */
export async function categorizeTransaction(
  description: string,
  categories: Category[]
): Promise<string | null> {
  try {
    const categoryList = categories
      .map((cat) => `${cat.id}: ${cat.name}`)
      .join("\n");

    const prompt = `You are a financial transaction categorization assistant. Given a transaction description and a list of categories, determine the most appropriate category.

Transaction: "${description}"

Available categories:
${categoryList}

Return ONLY the category ID that best matches this transaction. If you're uncertain, return "UNCERTAIN".
Do not include any explanation, just the category ID or "UNCERTAIN".`;

    const result = await getModel().generateContent(prompt);
    const response = result.response.text().trim();

    // Return null if uncertain or invalid response
    if (response === "UNCERTAIN" || !categories.find((c) => c.id === response)) {
      return null;
    }

    return response;
  } catch (error) {
    console.error("Error categorizing transaction:", error);
    return null;
  }
}

/**
 * Categorize multiple transactions in a single batch for efficiency
 * @param transactions - Array of transactions with id and description
 * @param categories - Available categories
 * @returns Record mapping transaction IDs to category IDs
 */
export async function categorizeBatch(
  transactions: { id: string; description: string }[],
  categories: Category[]
): Promise<Record<string, string>> {
  try {
    const categoryList = categories
      .map((cat) => `${cat.id}: ${cat.name}`)
      .join("\n");

    const transactionList = transactions
      .map((t) => `${t.id}: ${t.description}`)
      .join("\n");

    const prompt = `You are a financial transaction categorization assistant. Given a list of transactions and available categories, categorize each transaction.

Transactions:
${transactionList}

Available categories:
${categoryList}

Return a JSON object mapping transaction IDs to category IDs. Only include transactions you're confident about. Use this exact format:
{"transaction_id": "category_id", ...}

Return only valid JSON, no additional text or markdown formatting.`;

    const result = await getModel().generateContent(prompt);
    const response = result.response.text().trim();

    // Remove markdown code blocks if present
    let jsonString = response;
    if (jsonString.startsWith("```")) {
      jsonString = jsonString.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    }

    // Parse the JSON response
    const categorizations = JSON.parse(jsonString) as Record<string, string>;

    // Validate that all category IDs exist
    const validCategoryIds = new Set(categories.map((c) => c.id));
    const validCategorizations: Record<string, string> = {};

    for (const [transactionId, categoryId] of Object.entries(categorizations)) {
      if (validCategoryIds.has(categoryId)) {
        validCategorizations[transactionId] = categoryId;
      }
    }

    return validCategorizations;
  } catch (error) {
    console.error("Error categorizing batch:", error);
    return {};
  }
}

/**
 * Clean up raw merchant descriptions from bank statements
 * @param description - Raw merchant description
 * @returns Cleaned, properly formatted merchant name
 */
export async function detectMerchant(description: string): Promise<string> {
  try {
    const prompt = `You are a merchant name cleanup assistant. Clean up this raw transaction description to extract just the merchant name.

Raw description: "${description}"

Rules:
- Remove store numbers (e.g., #7558, # 275)
- Remove phone numbers
- Remove locations (city, state abbreviations)
- Remove extra punctuation
- Use proper capitalization (Title Case)
- Return only the merchant name, nothing else

Examples:
"TIM HORTONS #7558 905-845-9430, ON" → "Tim Hortons"
"DOLLARAMA # 275 MISSISSAUGA, ON" → "Dollarama"
"AMAZON.COM*2K8HY3PQ2 AMZN.COM/BILL" → "Amazon"
"SQ *COFFEE SHOP DOWNTOWN" → "Coffee Shop"

Return only the cleaned merchant name:`;

    const result = await getModel().generateContent(prompt);
    const response = result.response.text().trim();

    // If the response is empty or looks invalid, return original
    if (!response || response.length > description.length) {
      return description;
    }

    return response;
  } catch (error) {
    console.error("Error detecting merchant:", error);
    return description;
  }
}

/**
 * Generate monthly spending insights
 * @param transactions - Transactions for the month
 * @param income - Total income
 * @param expenses - Total expenses
 * @returns Generated insight text
 */
export async function generateMonthlyInsights(
  transactions: Transaction[],
  income: number,
  expenses: number
): Promise<string> {
  try {
    // Calculate category breakdown
    const categoryTotals = new Map<string, number>();
    transactions.forEach((t) => {
      if (t.categoryName && t.amount > 0) {
        // Only expenses
        const current = categoryTotals.get(t.categoryName) || 0;
        categoryTotals.set(t.categoryName, current + t.amount);
      }
    });

    // Get top 3 categories
    const topCategories = Array.from(categoryTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amount]) => `${name}: $${(amount / 100).toFixed(2)}`);

    const prompt = `You are a personal finance advisor. Generate a brief, conversational insight about this month's spending.

Stats:
- Total Income: $${(Math.abs(income) / 100).toFixed(2)}
- Total Expenses: $${(expenses / 100).toFixed(2)}
- Net: $${((Math.abs(income) - expenses) / 100).toFixed(2)}
- Top spending categories: ${topCategories.join(", ")}

Generate 2-3 sentences that:
1. Summarize the overall financial situation
2. Mention the top spending categories
3. Provide a brief, actionable insight or observation

Keep it conversational and helpful. Don't use emojis.`;

    const result = await getModel().generateContent(prompt);
    const response = result.response.text().trim();

    return response;
  } catch (error) {
    console.error("Error generating insights:", error);
    return "Unable to generate insights at this time. Check back later for spending analysis.";
  }
}

/**
 * Suggest categories for imported transactions
 * @param transactions - Parsed transactions from import
 * @param categories - Available categories
 * @returns Transactions with categoryId populated where possible
 */
export async function suggestCategories(
  transactions: ParsedTransaction[],
  categories: Category[]
): Promise<ParsedTransaction[]> {
  try {
    // Prepare transactions for batch categorization
    const transactionsToCategorizе = transactions.map((t) => ({
      id: t.id,
      description: t.description,
    }));

    // Get categorizations
    const categorizations = await categorizeBatch(
      transactionsToCategorizе,
      categories
    );

    // Apply categorizations to transactions
    return transactions.map((transaction) => ({
      ...transaction,
      categoryId: categorizations[transaction.id] || transaction.categoryId,
    }));
  } catch (error) {
    console.error("Error suggesting categories:", error);
    return transactions;
  }
}
