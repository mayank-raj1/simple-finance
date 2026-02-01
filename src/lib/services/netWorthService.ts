import {
  collection,
  doc,
  getDocs,
  addDoc,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db as getDb } from "../firebase/config";
import { NetWorthSnapshot, NetWorthPoint } from "../types/netWorth";
import { Transaction } from "../types/transaction";
import { Account } from "../types/account";
import { getTotalsByClassification } from "./accountService";

// Get the net worth history collection reference for a user
function getNetWorthHistoryRef(userId: string) {
  return collection(getDb(), "users", userId, "netWorthHistory");
}

/**
 * Save current net worth snapshot
 */
export async function saveNetWorthSnapshot(userId: string): Promise<void> {
  const totals = await getTotalsByClassification(userId);
  const netWorthHistoryRef = getNetWorthHistoryRef(userId);

  await addDoc(netWorthHistoryRef, {
    date: serverTimestamp(),
    assets: totals.assets,
    liabilities: totals.liabilities,
    netWorth: totals.netWorth,
  });
}

/**
 * Get net worth history for charting
 */
export async function getNetWorthHistory(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<NetWorthPoint[]> {
  const netWorthHistoryRef = getNetWorthHistoryRef(userId);

  const q = query(
    netWorthHistoryRef,
    where("date", ">=", Timestamp.fromDate(startDate)),
    where("date", "<=", Timestamp.fromDate(endDate)),
    orderBy("date", "asc")
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => {
    const data = doc.data() as NetWorthSnapshot;
    return {
      date: data.date.toDate().toISOString(),
      assets: data.assets,
      liabilities: data.liabilities,
      netWorth: data.netWorth,
    };
  });
}

/**
 * Generate historical net worth data from transactions
 * This works backwards from current balances to calculate net worth at each transaction date
 */
export async function generateHistoricalNetWorth(
  userId: string,
  transactions: Transaction[],
  accounts: Account[]
): Promise<NetWorthPoint[]> {
  // Create a map of current balances by account
  const currentBalances = new Map<string, number>();
  accounts.forEach((account) => {
    currentBalances.set(account.id, account.balance);
  });

  // Sort transactions by date (newest first)
  const sortedTransactions = [...transactions].sort((a, b) => {
    return b.date.toMillis() - a.date.toMillis();
  });

  // Track balance changes over time
  const balanceHistory = new Map<string, Map<string, number>>(); // date -> accountId -> balance

  // Start with current date and current balances
  const today = new Date().toISOString().split("T")[0];
  balanceHistory.set(today, new Map(currentBalances));

  // Work backwards through transactions
  for (const tx of sortedTransactions) {
    const txDate = tx.date.toDate().toISOString().split("T")[0];
    const accountId = tx.accountId;

    // Get the most recent balance for this account (or current balance)
    const latestBalances = Array.from(balanceHistory.values())[balanceHistory.size - 1];
    const currentBalance = latestBalances.get(accountId) || currentBalances.get(accountId) || 0;

    // Calculate balance before this transaction
    // Remember: amount is stored as positive for expenses, negative for income
    // To get previous balance, we add the amount back (undo the transaction)
    const balanceBeforeTx = currentBalance + tx.amount;

    // Get or create balance map for this date
    let dateBalances = balanceHistory.get(txDate);
    if (!dateBalances) {
      // Clone the latest balances
      dateBalances = new Map(latestBalances);
      balanceHistory.set(txDate, dateBalances);
    }

    // Update the account balance for this date
    dateBalances.set(accountId, balanceBeforeTx);

    // Update all subsequent dates with this change
    for (const [date, balances] of balanceHistory.entries()) {
      if (date > txDate) {
        const prevBalance = balances.get(accountId) || 0;
        balances.set(accountId, prevBalance + tx.amount);
      }
    }
  }

  // Convert balance history to net worth points
  const netWorthPoints: NetWorthPoint[] = [];

  // Get account classifications
  const accountClassifications = new Map<string, "asset" | "liability">();
  accounts.forEach((account) => {
    accountClassifications.set(account.id, account.classification);
  });

  // Sort dates
  const sortedDates = Array.from(balanceHistory.keys()).sort();

  for (const date of sortedDates) {
    const balances = balanceHistory.get(date)!;
    let assets = 0;
    let liabilities = 0;

    for (const [accountId, balance] of balances.entries()) {
      const classification = accountClassifications.get(accountId);
      if (classification === "asset") {
        assets += balance;
      } else if (classification === "liability") {
        liabilities += balance;
      }
    }

    netWorthPoints.push({
      date,
      assets,
      liabilities,
      netWorth: assets - liabilities,
    });
  }

  return netWorthPoints;
}

/**
 * Get net worth summary for a period
 */
export async function getNetWorthSummary(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<{
  current: number;
  start: number;
  change: number;
  changePercent: number;
}> {
  const history = await getNetWorthHistory(userId, startDate, endDate);

  if (history.length === 0) {
    return {
      current: 0,
      start: 0,
      change: 0,
      changePercent: 0,
    };
  }

  const start = history[0].netWorth;
  const current = history[history.length - 1].netWorth;
  const change = current - start;
  const changePercent = start !== 0 ? (change / Math.abs(start)) * 100 : 0;

  return {
    current,
    start,
    change,
    changePercent,
  };
}
