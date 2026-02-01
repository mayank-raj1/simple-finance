# Gemini AI Service Documentation

## Overview

The Gemini AI Service provides intelligent financial transaction management features for the simple-finance application, including:

- Automatic transaction categorization
- Batch categorization for CSV imports
- Merchant name cleanup
- Monthly spending insights generation

## Setup

### 1. Install Dependencies

The `@google/generative-ai` package has been installed:

```bash
npm install @google/generative-ai
```

### 2. Configure API Key

Get your Gemini API key from: https://aistudio.google.com/app/apikey

Add it to your `.env.local` file:

```bash
NEXT_PUBLIC_GEMINI_API_KEY=your_actual_gemini_api_key_here
```

**Note:** The API key is prefixed with `NEXT_PUBLIC_` to be accessible on the client side. While this exposes the key, you should implement additional security measures like:
- Rate limiting on your backend
- API key restrictions in Google Cloud Console (restrict to your domain)
- Monitoring usage in the Google AI Studio

## File Structure

```
src/lib/services/
├── geminiService.ts       # Main Gemini AI service
├── index.ts              # Service exports
└── ...
```

## API Reference

### Types

#### ParsedTransaction

Used for CSV import transactions before they're saved to Firestore:

```typescript
interface ParsedTransaction {
  id: string;           // Temporary ID for tracking
  description: string;  // Transaction description
  amount: number;       // Amount in cents
  date: Date;          // Transaction date
  categoryId?: string; // Optional category ID (populated by AI)
}
```

### Functions

#### categorizeTransaction

Categorize a single transaction using AI.

```typescript
async function categorizeTransaction(
  description: string,
  categories: Category[]
): Promise<string | null>
```

**Parameters:**
- `description`: The transaction description (e.g., "STARBUCKS #1234")
- `categories`: Array of available categories

**Returns:**
- Category ID if confident, or `null` if uncertain

**Example:**

```typescript
import { categorizeTransaction } from "@/lib/services/geminiService";
import { getCategories } from "@/lib/services/categoryService";

const categories = await getCategories(userId);
const categoryId = await categorizeTransaction(
  "STARBUCKS COFFEE #1234",
  categories
);

if (categoryId) {
  console.log("Suggested category:", categoryId);
}
```

#### categorizeBatch

Categorize multiple transactions in a single API call for efficiency.

```typescript
async function categorizeBatch(
  transactions: { id: string; description: string }[],
  categories: Category[]
): Promise<Record<string, string>>
```

**Parameters:**
- `transactions`: Array of transactions with id and description
- `categories`: Array of available categories

**Returns:**
- Object mapping transaction IDs to category IDs

**Example:**

```typescript
import { categorizeBatch } from "@/lib/services/geminiService";

const transactions = [
  { id: "1", description: "STARBUCKS COFFEE" },
  { id: "2", description: "UBER TRIP" },
  { id: "3", description: "GROCERY STORE" },
];

const categorizations = await categorizeBatch(transactions, categories);
// Returns: { "1": "food-drink-id", "2": "transport-id", "3": "food-drink-id" }
```

#### detectMerchant

Clean up raw merchant descriptions from bank statements.

```typescript
async function detectMerchant(description: string): Promise<string>
```

**Parameters:**
- `description`: Raw transaction description

**Returns:**
- Cleaned merchant name

**Example:**

```typescript
import { detectMerchant } from "@/lib/services/geminiService";

const cleaned = await detectMerchant(
  "TIM HORTONS #7558 905-845-9430, ON"
);
console.log(cleaned); // "Tim Hortons"

const cleaned2 = await detectMerchant(
  "DOLLARAMA # 275 MISSISSAUGA, ON"
);
console.log(cleaned2); // "Dollarama"
```

#### generateMonthlyInsights

Generate a conversational summary of monthly spending patterns.

```typescript
async function generateMonthlyInsights(
  transactions: Transaction[],
  income: number,
  expenses: number
): Promise<string>
```

**Parameters:**
- `transactions`: Array of transactions for the month
- `income`: Total income in cents (as negative number)
- `expenses`: Total expenses in cents

**Returns:**
- 2-3 sentence insight about spending

**Example:**

```typescript
import { generateMonthlyInsights } from "@/lib/services/geminiService";
import { getTransactions } from "@/lib/services/transactionService";

const transactions = await getTransactions(userId, {
  startDate: new Date("2025-01-01"),
  endDate: new Date("2025-01-31"),
});

const income = transactions
  .filter(t => t.amount < 0)
  .reduce((sum, t) => sum + t.amount, 0);

const expenses = transactions
  .filter(t => t.amount > 0)
  .reduce((sum, t) => sum + t.amount, 0);

const insights = await generateMonthlyInsights(
  transactions,
  income,
  expenses
);

console.log(insights);
// Example output: "You spent $2,450 this month, with Food & Drink
// ($850) and Transportation ($600) being your top categories.
// Your spending was 15% higher than last month, mainly due to
// increased entertainment expenses."
```

#### suggestCategories

Helper function for CSV import to suggest categories for all transactions.

```typescript
async function suggestCategories(
  transactions: ParsedTransaction[],
  categories: Category[]
): Promise<ParsedTransaction[]>
```

**Parameters:**
- `transactions`: Parsed transactions from CSV
- `categories`: Available categories

**Returns:**
- Transactions with `categoryId` populated where AI made suggestions

**Example:**

```typescript
import { suggestCategories } from "@/lib/services/geminiService";

// In your CSV import component
const handleImport = async (csvData: ParsedTransaction[]) => {
  // Get user's categories
  const categories = await getCategories(userId);

  // Get AI suggestions
  const withCategories = await suggestCategories(csvData, categories);

  // Now show preview to user with suggested categories
  setPreviewData(withCategories);
};
```

## Usage Examples

### Example 1: Transaction Form with Auto-Categorization

```typescript
"use client";

import { useState } from "react";
import { categorizeTransaction } from "@/lib/services/geminiService";
import { useCategories } from "@/lib/hooks/useCategories";

export function TransactionForm() {
  const { categories } = useCategories();
  const [description, setDescription] = useState("");
  const [suggestedCategory, setSuggestedCategory] = useState<string | null>(null);

  const handleDescriptionChange = async (value: string) => {
    setDescription(value);

    // Auto-suggest category as user types
    if (value.length > 3) {
      const categoryId = await categorizeTransaction(value, categories);
      setSuggestedCategory(categoryId);
    }
  };

  return (
    <form>
      <input
        value={description}
        onChange={(e) => handleDescriptionChange(e.target.value)}
        placeholder="Transaction description"
      />
      {suggestedCategory && (
        <div>
          Suggested category: {categories.find(c => c.id === suggestedCategory)?.name}
        </div>
      )}
    </form>
  );
}
```

### Example 2: CSV Import with Batch Categorization

```typescript
"use client";

import { useState } from "react";
import { suggestCategories, ParsedTransaction } from "@/lib/services/geminiService";
import { useCategories } from "@/lib/hooks/useCategories";

export function ImportPreview() {
  const { categories } = useCategories();
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSuggestAll = async () => {
    setLoading(true);
    try {
      const categorized = await suggestCategories(transactions, categories);
      setTransactions(categorized);
    } catch (error) {
      console.error("Failed to categorize:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button onClick={handleSuggestAll} disabled={loading}>
        {loading ? "Suggesting categories..." : "Auto-categorize all"}
      </button>
      {/* Render transaction preview */}
    </div>
  );
}
```

### Example 3: Monthly Dashboard with Insights

```typescript
"use client";

import { useEffect, useState } from "react";
import { generateMonthlyInsights } from "@/lib/services/geminiService";
import { useTransactions } from "@/lib/hooks/useTransactions";

export function MonthlyInsights() {
  const { transactions } = useTransactions();
  const [insights, setInsights] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInsights = async () => {
      const income = transactions
        .filter(t => t.amount < 0)
        .reduce((sum, t) => sum + t.amount, 0);

      const expenses = transactions
        .filter(t => t.amount > 0)
        .reduce((sum, t) => sum + t.amount, 0);

      const generatedInsights = await generateMonthlyInsights(
        transactions,
        income,
        expenses
      );

      setInsights(generatedInsights);
      setLoading(false);
    };

    if (transactions.length > 0) {
      loadInsights();
    }
  }, [transactions]);

  return (
    <div className="p-4 bg-blue-50 rounded-lg">
      <h3 className="font-semibold mb-2">Monthly Insights</h3>
      {loading ? (
        <p>Generating insights...</p>
      ) : (
        <p className="text-sm">{insights}</p>
      )}
    </div>
  );
}
```

## Error Handling

All functions include built-in error handling:

- Returns sensible defaults on error (`null`, empty object, original value)
- Logs errors to console for debugging
- Never throws exceptions to the caller
- Gracefully handles API rate limits and network issues

## Performance Considerations

### Rate Limiting

Gemini API has rate limits. For production apps:

1. **Debounce user input** when using `categorizeTransaction` in forms
2. **Use batch functions** (`categorizeBatch`) instead of multiple single calls
3. **Cache results** when possible
4. **Implement retry logic** for transient failures

### Example: Debounced Auto-categorization

```typescript
import { useCallback } from "react";
import { debounce } from "lodash";

const debouncedCategorize = useCallback(
  debounce(async (desc: string) => {
    const categoryId = await categorizeTransaction(desc, categories);
    setSuggestedCategory(categoryId);
  }, 500),
  [categories]
);
```

## Security Considerations

### API Key Protection

While the API key is exposed on the client (NEXT_PUBLIC_*), implement these safeguards:

1. **Set up API key restrictions** in Google AI Studio:
   - Restrict to your domain
   - Set usage quotas
   - Monitor for abuse

2. **Consider server-side proxy** for production:
   ```typescript
   // app/api/ai/categorize/route.ts
   import { categorizeTransaction } from "@/lib/services/geminiService";

   export async function POST(request: Request) {
     const { description, categories } = await request.json();
     const categoryId = await categorizeTransaction(description, categories);
     return Response.json({ categoryId });
   }
   ```

3. **Implement rate limiting** on your backend to prevent abuse

## Testing

Since the service makes external API calls, consider:

1. **Mock the Gemini API** in tests
2. **Use environment variables** to disable AI features in CI/CD
3. **Test with fallback values** when API is unavailable

```typescript
// In tests
jest.mock("@/lib/services/geminiService", () => ({
  categorizeTransaction: jest.fn().mockResolvedValue("mock-category-id"),
}));
```

## Troubleshooting

### "Gemini API key is not configured"

- Ensure `NEXT_PUBLIC_GEMINI_API_KEY` is set in `.env.local`
- Restart the dev server after adding environment variables

### API returns null or empty results

- Check console for error messages
- Verify API key is valid and has quota remaining
- Check network connectivity
- Ensure categories array is not empty

### TypeScript errors with imports

- The service uses relative imports (`../types/category`) for better TypeScript compatibility
- Import the service using: `import { ... } from "@/lib/services/geminiService"`

## Future Enhancements

Possible improvements:

1. **Receipt OCR**: Extract transaction details from receipt images
2. **Budget recommendations**: AI-powered budget suggestions
3. **Anomaly detection**: Flag unusual spending patterns
4. **Natural language queries**: "How much did I spend on food last month?"
5. **Predictive analytics**: Forecast future expenses

## License

This service is part of the simple-finance application.
