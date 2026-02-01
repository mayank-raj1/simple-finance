# Transfer Matching & Net Worth History - File Structure

## Complete File Tree

```
simple-finance/
├── src/
│   ├── lib/
│   │   ├── types/
│   │   │   ├── transaction.ts          [MODIFIED] - Added transfer fields
│   │   │   ├── transfer.ts             [NEW] - Transfer pair interface
│   │   │   └── netWorth.ts            [NEW] - Net worth interfaces
│   │   │
│   │   ├── services/
│   │   │   ├── index.ts               [MODIFIED] - Export new services
│   │   │   ├── transferService.ts     [NEW] - Transfer detection & linking
│   │   │   └── netWorthService.ts     [NEW] - Net worth calculations
│   │   │
│   │   └── hooks/
│   │       ├── useTransferSuggestions.ts [NEW] - Transfer suggestions hook
│   │       └── useNetWorthHistory.ts    [NEW] - Net worth history hook
│   │
│   ├── components/
│   │   ├── ui/
│   │   │   └── tooltip.tsx            [EXISTS] - Tooltip component
│   │   │
│   │   ├── transfers/
│   │   │   └── TransferSuggestions.tsx [NEW] - Transfer suggestions UI
│   │   │
│   │   ├── networth/
│   │   │   └── NetWorthSection.tsx    [NEW] - Net worth history UI
│   │   │
│   │   ├── transactions/
│   │   │   └── TransactionRow.tsx     [MODIFIED] - Transfer indicators
│   │   │
│   │   └── charts/
│   │       └── NetWorthChart.tsx      [EXISTS] - Chart component
│   │
│   └── app/
│       └── (dashboard)/
│           └── page.tsx               [MODIFIED] - Added NetWorthSection
│
├── IMPLEMENTATION_SUMMARY.md          [NEW] - Complete implementation docs
├── QUICK_START_GUIDE.md              [NEW] - Quick reference guide
└── FEATURE_FILE_STRUCTURE.md         [NEW] - This file
```

## File Details

### New Files Created (10)

1. **src/lib/types/transfer.ts** (9 lines)
   - TransferPair interface

2. **src/lib/types/netWorth.ts** (15 lines)
   - NetWorthSnapshot interface
   - NetWorthPoint interface

3. **src/lib/services/transferService.ts** (161 lines)
   - detectTransfers() function
   - linkTransfer() function
   - unlinkTransfer() function

4. **src/lib/services/netWorthService.ts** (198 lines)
   - saveNetWorthSnapshot() function
   - getNetWorthHistory() function
   - generateHistoricalNetWorth() function
   - getNetWorthSummary() function

5. **src/lib/hooks/useTransferSuggestions.ts** (102 lines)
   - useTransferSuggestions() hook

6. **src/lib/hooks/useNetWorthHistory.ts** (110 lines)
   - useNetWorthHistory() hook

7. **src/components/transfers/TransferSuggestions.tsx** (144 lines)
   - TransferSuggestions component

8. **src/components/networth/NetWorthSection.tsx** (153 lines)
   - NetWorthSection component

9. **IMPLEMENTATION_SUMMARY.md** (400+ lines)
   - Complete implementation documentation

10. **QUICK_START_GUIDE.md** (300+ lines)
    - Quick reference and usage guide

### Modified Files (4)

1. **src/lib/types/transaction.ts**
   - Added: `linkedTransactionId?: string`
   - Added: `isTransfer?: boolean`

2. **src/components/transactions/TransactionRow.tsx**
   - Added: Import ArrowLeftRight icon
   - Added: Import Tooltip components
   - Modified: Icon display logic for transfers
   - Modified: Color coding for transfers
   - Added: Transfer badge with tooltip
   - Modified: Sign display logic

3. **src/app/(dashboard)/page.tsx**
   - Added: Import NetWorthSection
   - Added: NetWorthSection component in render

4. **src/lib/services/index.ts**
   - Added: Export transferService
   - Added: Export netWorthService

### Existing Files Used (3)

1. **src/components/ui/tooltip.tsx**
   - Used by TransactionRow for transfer badge tooltip

2. **src/components/charts/NetWorthChart.tsx**
   - Used by NetWorthSection for chart display

3. **src/lib/firebase/config.ts**
   - Used by all services for Firestore access

## Code Statistics

### Lines of Code Added
- TypeScript files: ~1,250 lines
- Documentation: ~800 lines
- **Total: ~2,050 lines**

### Components Created
- 2 new React components
- 2 new custom hooks
- 2 new TypeScript services
- 2 new TypeScript type definitions

### Dependencies Used
- firebase/firestore (already in project)
- lucide-react (already in project)
- date-fns (already in project)
- recharts (already in project)
- @radix-ui/react-tooltip (already in project)

## Database Collections

### New Firestore Collections
```
/users/{userId}/netWorthHistory/{snapshotId}
```

### Modified Firestore Documents
```
/users/{userId}/transactions/{transactionId}
  - linkedTransactionId (new field)
  - isTransfer (new field)
```

## API Surface

### Public Functions (8)

Transfer Service:
- `detectTransfers(transactions: Transaction[]): TransferPair[]`
- `linkTransfer(userId: string, tx1Id: string, tx2Id: string): Promise<void>`
- `unlinkTransfer(userId: string, txId: string): Promise<void>`

Net Worth Service:
- `saveNetWorthSnapshot(userId: string): Promise<void>`
- `getNetWorthHistory(userId: string, start: Date, end: Date): Promise<NetWorthPoint[]>`
- `generateHistoricalNetWorth(userId: string, txs: Transaction[], accounts: Account[]): Promise<NetWorthPoint[]>`
- `getNetWorthSummary(userId: string, start: Date, end: Date): Promise<Summary>`

### Public Hooks (2)
- `useTransferSuggestions()`
- `useNetWorthHistory()`

### Public Components (2)
- `<TransferSuggestions />`
- `<NetWorthSection />`

## Type Definitions

### New Types (4)
```typescript
// Transfer types
interface TransferPair {
  id: string;
  transaction1Id: string;
  transaction2Id: string;
  amount: number;
  date: Date;
  fromAccountId: string;
  toAccountId: string;
  confidence: number;
}

// Net Worth types
interface NetWorthSnapshot {
  id: string;
  date: Timestamp;
  assets: number;
  liabilities: number;
  netWorth: number;
}

interface NetWorthPoint {
  date: string;
  assets: number;
  liabilities: number;
  netWorth: number;
}

type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";
```

## Integration Points

### Dashboard Integration
```typescript
// src/app/(dashboard)/page.tsx
import { NetWorthSection } from "@/components/networth/NetWorthSection";

export default function DashboardPage() {
  return (
    <div>
      {/* ... existing content ... */}
      <NetWorthSection />  {/* Added here */}
      {/* ... more content ... */}
    </div>
  );
}
```

### Transaction Display Integration
```typescript
// src/components/transactions/TransactionRow.tsx
// Automatically shows transfer indicator for transactions with:
// - isTransfer: true
// - linkedTransactionId: set
```

### Custom Page Integration Example
```typescript
// Create new page: src/app/(dashboard)/transfers/page.tsx
import { useTransferSuggestions } from "@/lib/hooks/useTransferSuggestions";
import { TransferSuggestions } from "@/components/transfers/TransferSuggestions";

export default function TransfersPage() {
  const { suggestions, linkPair, dismissPair } = useTransferSuggestions();
  const accountsMap = new Map(/* ... */);

  return <TransferSuggestions suggestions={suggestions} {...} />;
}
```

## Testing Checklist

- [x] TypeScript compilation (no errors)
- [ ] Transfer detection with same-day transactions
- [ ] Transfer detection with 3-day window
- [ ] Transfer linking updates both transactions
- [ ] Transfer unlinking removes both links
- [ ] Net worth history generates from transactions
- [ ] Net worth history displays in chart
- [ ] Time range selection works
- [ ] Summary calculations are correct
- [ ] Empty state handling
- [ ] Loading state handling
- [ ] Error state handling

## Deployment Checklist

- [x] All files created
- [x] TypeScript types defined
- [x] Services implemented
- [x] Hooks implemented
- [x] Components created
- [x] UI integration complete
- [x] Documentation written
- [ ] Database indexes created (optional optimization)
- [ ] Environment variables configured (if needed)
- [ ] Firebase rules updated (if needed)

## Next Steps for Developers

1. **Test the features**: Create test transactions and verify transfer detection
2. **Customize styling**: Adjust colors, spacing, layouts to match your design
3. **Add page for transfers**: Create dedicated transfers page with TransferSuggestions
4. **Schedule snapshots**: Set up cron job to save daily net worth snapshots
5. **Add export features**: Allow users to export net worth data
6. **Enhance detection**: Add ML or additional heuristics for transfer detection
7. **Add notifications**: Notify users of detected transfer suggestions
