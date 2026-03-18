"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import type { Tag } from "@/lib/types/tag";
import type { Transaction } from "@/lib/types/transaction";
import type { TransactionDeleteTarget } from "@/lib/utils/transactionDeleteFlow";
import {
  DashboardEmptyState,
  DashboardSurface,
  DashboardTable,
  DashboardTableHeadRow,
} from "@/components/design-system";
import { TransactionsExpandableRow } from "@/components/transactions/TransactionsExpandableRow";

interface TransactionsExpandableTableProps {
  filteredTransactions: Transaction[];
  loading: boolean;
  onDeleteTransaction: (target: TransactionDeleteTarget) => void;
  tagsById: Map<string, Tag>;
  transactions: Transaction[];
}

function LoadingRows() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="h-14 animate-pulse rounded-2xl bg-white/[0.04]"
        />
      ))}
    </div>
  );
}

export function TransactionsExpandableTable({
  filteredTransactions,
  loading,
  onDeleteTransaction,
  tagsById,
  transactions,
}: TransactionsExpandableTableProps) {
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-w-0">
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {transactions.length === 0 ? (
        <DashboardEmptyState
          icon={ArrowLeftRight}
          title="No transactions yet"
          description="Add your first transaction to start tracking your spending."
          action={{
            href: "/transactions/new",
            label: "Add transaction",
          }}
          variant="soft"
        />
      ) : filteredTransactions.length === 0 ? (
        <DashboardSurface padding="sm" variant="soft">
          <p className="py-8 text-center text-sm text-gray-400">
            No transactions match your current filters.
          </p>
        </DashboardSurface>
      ) : (
        <DashboardTable>
            <thead>
              <DashboardTableHeadRow>
                <th className="w-8 pb-2.5 pr-3 font-medium" />
                <th className="pb-2.5 pr-4 font-medium">Merchant</th>
                <th className="pb-2.5 pr-4 font-medium">Category</th>
                <th className="hidden pb-2.5 pr-4 font-medium sm:table-cell">
                  Date
                </th>
                <th className="pb-2.5 font-medium text-right">Amount</th>
                <th className="w-8 pb-2.5 font-medium" />
              </DashboardTableHeadRow>
            </thead>
            <tbody>
              {filteredTransactions.map((transaction, index) => (
                <TransactionsExpandableRow
                  key={transaction.id}
                  animationDelayMs={index * 35}
                  expanded={expandedRowId === transaction.id}
                  index={index}
                  onDelete={onDeleteTransaction}
                  onToggle={() =>
                    setExpandedRowId((current) =>
                      current === transaction.id ? null : transaction.id
                    )
                  }
                  tags={transaction.tagIds
                    .map((tagId) => tagsById.get(tagId))
                    .filter((tag): tag is Tag => Boolean(tag))}
                  transaction={transaction}
                />
              ))}
            </tbody>
        </DashboardTable>
      )}
    </div>
  );
}
