"use client";

import { Transaction } from "@/lib/types/transaction";
import { TransactionRow } from "./TransactionRow";
import { format, isToday, isYesterday, parseISO } from "date-fns";

interface TransactionListProps {
  transactions: Transaction[];
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
}

// Group transactions by date
function groupByDate(transactions: Transaction[]) {
  const groups: Record<string, Transaction[]> = {};

  transactions.forEach((tx) => {
    const date = tx.date.toDate();
    const key = format(date, "yyyy-MM-dd");

    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(tx);
  });

  return Object.entries(groups).sort(
    ([a], [b]) => new Date(b).getTime() - new Date(a).getTime()
  );
}

function formatDateHeader(dateStr: string) {
  const date = parseISO(dateStr);

  if (isToday(date)) {
    return "TODAY";
  }
  if (isYesterday(date)) {
    return "YESTERDAY";
  }
  return format(date, "EEEE, MMMM d, yyyy").toUpperCase();
}

export function TransactionList({
  transactions,
  onEdit,
  onDelete,
}: TransactionListProps) {
  const grouped = groupByDate(transactions);

  return (
    <div className="space-y-6">
      {grouped.map(([date, txs]) => (
        <div key={date}>
          <h3 className="text-xs font-medium text-gray-400 tracking-wider mb-3">
            {formatDateHeader(date)}
          </h3>
          <div className="space-y-2">
            {txs.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
