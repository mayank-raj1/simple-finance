# Gemini AI Service - Quick Start Guide

## Setup (One-time)

1. **Get your Gemini API key**: https://aistudio.google.com/app/apikey

2. **Add to `.env.local`**:
   ```bash
   NEXT_PUBLIC_GEMINI_API_KEY=your_actual_api_key_here
   ```

3. **Restart dev server**:
   ```bash
   npm run dev
   ```

## Quick Usage

### Import the service:

```typescript
import {
  categorizeTransaction,
  categorizeBatch,
  detectMerchant,
  generateMonthlyInsights,
  suggestCategories,
} from "@/lib/services/geminiService";
```

### Example 1: Auto-categorize a single transaction

```typescript
const categoryId = await categorizeTransaction(
  "STARBUCKS COFFEE #1234",
  categories
);

if (categoryId) {
  // Use the suggested category
}
```

### Example 2: Batch categorize multiple transactions

```typescript
const transactions = [
  { id: "1", description: "STARBUCKS COFFEE" },
  { id: "2", description: "UBER TRIP" },
  { id: "3", description: "WALMART" },
];

const categorizations = await categorizeBatch(transactions, categories);
// Returns: { "1": "food-category-id", "2": "transport-id", ... }
```

### Example 3: Clean up merchant name

```typescript
const clean = await detectMerchant("TIM HORTONS #7558 905-845-9430, ON");
// Returns: "Tim Hortons"
```

### Example 4: Generate insights

```typescript
const insights = await generateMonthlyInsights(
  transactions,
  totalIncome,
  totalExpenses
);
// Returns: "You spent $2,450 this month, with Food & Drink ($850)..."
```

### Example 5: CSV Import with auto-categorization

```typescript
const categorized = await suggestCategories(parsedTransactions, categories);
// Returns transactions with categoryId populated
```

## Common Patterns

### Debounced auto-suggest in forms:

```typescript
import { debounce } from "lodash";

const debouncedCategorize = useCallback(
  debounce(async (description: string) => {
    const categoryId = await categorizeTransaction(description, categories);
    setSuggestedCategory(categoryId);
  }, 500),
  [categories]
);
```

### Loading state:

```typescript
const [loading, setLoading] = useState(false);

const handleCategorize = async () => {
  setLoading(true);
  try {
    const categoryId = await categorizeTransaction(description, categories);
    // Use categoryId
  } finally {
    setLoading(false);
  }
};
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Gemini API key is not configured" | Add `NEXT_PUBLIC_GEMINI_API_KEY` to `.env.local` and restart server |
| Returns null/empty | Check console for errors, verify API key is valid |
| TypeScript errors | Use `@/lib/services/geminiService` import path |

## Tips

- ✅ Use `categorizeBatch` for multiple transactions (more efficient)
- ✅ Debounce user input to reduce API calls
- ✅ All functions handle errors gracefully (won't crash your app)
- ✅ Check console logs for debugging info

## Full Documentation

See `GEMINI_SERVICE_README.md` for complete documentation.
