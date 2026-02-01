# Quick Start Guide: Transfer Matching & Net Worth History

## Features Overview

### 1. Transfer Matching
Automatically detects and links transfers between accounts (e.g., moving money from checking to savings).

### 2. Net Worth History
Track your financial progress over time with historical net worth charting.

---

## Using Transfer Matching

### Automatic Detection
The system automatically detects potential transfers by looking for:
- Opposite amounts (one expense, one income)
- Same absolute value
- Within 3 days of each other
- Different accounts

### Display in UI
Transfers are visually distinct in transaction lists:
- **Blue icon** (ArrowLeftRight) instead of red/green
- **Blue background** highlight
- **"Transfer" badge** with tooltip
- **No +/- sign** on amount (neutral display)

### Linking Transfers

```typescript
import { linkTransfer } from "@/lib/services/transferService";

// Link two transactions as a transfer
await linkTransfer(userId, transaction1Id, transaction2Id);
```

### Using Transfer Suggestions Component

```typescript
"use client";

import { useTransferSuggestions } from "@/lib/hooks/useTransferSuggestions";
import { TransferSuggestions } from "@/components/transfers/TransferSuggestions";
import { useAccounts } from "@/lib/hooks/useAccounts";

export default function TransfersPage() {
  const { suggestions, loading, linkPair, dismissPair } = useTransferSuggestions();
  const { accounts } = useAccounts();

  const accountsMap = new Map(accounts.map(acc => [acc.id, acc.name]));

  if (loading) return <div>Loading suggestions...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Transfer Suggestions</h1>
      <TransferSuggestions
        suggestions={suggestions}
        onLink={linkPair}
        onDismiss={dismissPair}
        accountsMap={accountsMap}
      />
    </div>
  );
}
```

---

## Using Net Worth History

### Integration (Already Done on Dashboard)
The NetWorthSection component is already integrated into the main dashboard page.

### Using in Custom Pages

```typescript
"use client";

import { NetWorthSection } from "@/components/networth/NetWorthSection";

export default function NetWorthPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Net Worth</h1>
      <NetWorthSection />
    </div>
  );
}
```

### Direct API Usage

```typescript
import {
  getNetWorthHistory,
  saveNetWorthSnapshot,
  getNetWorthSummary
} from "@/lib/services/netWorthService";

// Save current snapshot (run this on a schedule)
await saveNetWorthSnapshot(userId);

// Get history for date range
const history = await getNetWorthHistory(
  userId,
  startDate,
  endDate
);

// Get summary with change calculations
const summary = await getNetWorthSummary(
  userId,
  startDate,
  endDate
);

console.log(`Net worth change: $${summary.change / 100}`);
console.log(`Change percentage: ${summary.changePercent}%`);
```

### Using the Hook

```typescript
import { useNetWorthHistory } from "@/lib/hooks/useNetWorthHistory";

export function MyNetWorthComponent() {
  const {
    history,
    loading,
    timeRange,
    setTimeRange,
    summary
  } = useNetWorthHistory();

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      {/* Time range buttons */}
      <button onClick={() => setTimeRange("1M")}>1 Month</button>
      <button onClick={() => setTimeRange("3M")}>3 Months</button>
      <button onClick={() => setTimeRange("6M")}>6 Months</button>
      <button onClick={() => setTimeRange("1Y")}>1 Year</button>
      <button onClick={() => setTimeRange("ALL")}>All Time</button>

      {/* Display summary */}
      {summary && (
        <div>
          <p>Current: ${summary.current / 100}</p>
          <p>Change: ${summary.change / 100}</p>
          <p>Change %: {summary.changePercent}%</p>
        </div>
      )}

      {/* Chart data */}
      {history.map(point => (
        <div key={point.date}>
          {point.date}: ${point.netWorth / 100}
        </div>
      ))}
    </div>
  );
}
```

---

## File Locations

### Types
- `/src/lib/types/transfer.ts` - Transfer pair interface
- `/src/lib/types/netWorth.ts` - Net worth interfaces
- `/src/lib/types/transaction.ts` - Updated with transfer fields

### Services
- `/src/lib/services/transferService.ts` - Transfer detection & linking
- `/src/lib/services/netWorthService.ts` - Net worth calculations & storage

### Hooks
- `/src/lib/hooks/useTransferSuggestions.ts` - Transfer suggestions hook
- `/src/lib/hooks/useNetWorthHistory.ts` - Net worth history hook

### Components
- `/src/components/transfers/TransferSuggestions.tsx` - Transfer suggestions UI
- `/src/components/networth/NetWorthSection.tsx` - Net worth history UI
- `/src/components/transactions/TransactionRow.tsx` - Updated with transfer display
- `/src/components/charts/NetWorthChart.tsx` - Chart component (already existed)

---

## Configuration

### Transfer Detection Settings
Edit `/src/lib/services/transferService.ts`:

```typescript
// Change the date window (currently 3 days)
const daysDiff = Math.abs(tx1.date.toMillis() - tx2.date.toMillis()) / (1000 * 60 * 60 * 24);
if (daysDiff > 3) { // Change this number
  break;
}

// Adjust confidence scoring
const confidence = Math.max(0.7, 1.0 - (daysDiff * 0.1)); // Adjust these values
```

### Net Worth History Settings
Edit `/src/lib/hooks/useNetWorthHistory.ts`:

```typescript
// Change default time range (currently "6M")
const [timeRange, setTimeRange] = useState<TimeRange>("6M");

// Change transaction limit for generation (currently 10000)
getTransactions(user.uid, { startDate, endDate }, 10000)
```

---

## Common Patterns

### 1. Show transfer suggestions on a dedicated page
Create `/src/app/(dashboard)/transfers/page.tsx` with the example code above.

### 2. Automatically save net worth snapshots
Create a cron job or scheduled function:

```typescript
// Run daily at midnight
export async function scheduleNetWorthSnapshot() {
  const users = await getAllUsers(); // Implement this

  for (const user of users) {
    try {
      await saveNetWorthSnapshot(user.id);
    } catch (error) {
      console.error(`Failed for user ${user.id}:`, error);
    }
  }
}
```

### 3. Display net worth on account pages
Import NetWorthSection and add it anywhere you need it.

### 4. Custom transfer detection
Modify `detectTransfers()` to add custom logic:

```typescript
// Example: Only detect transfers above $100
if (Math.abs(tx1.amount) < 10000) continue; // 10000 cents = $100
```

---

## Troubleshooting

### Transfers not detected?
1. Check transactions are within 3 days
2. Verify amounts are exactly opposite
3. Ensure different accounts
4. Check transactions aren't already linked

### Net worth history empty?
1. Ensure you have transactions
2. Check date range selection
3. Verify accounts have correct classifications
4. Try the "ALL" time range

### TypeScript errors?
Run: `npx tsc --noEmit` to check for errors.

---

## Support

For issues or questions:
1. Check the implementation summary: `/IMPLEMENTATION_SUMMARY.md`
2. Review the code documentation in service files
3. Ensure all dependencies are installed: `npm install`
4. Verify Firebase configuration is correct
