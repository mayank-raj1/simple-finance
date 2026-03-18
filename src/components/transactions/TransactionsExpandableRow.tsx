"use client";

import React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import type { Tag } from "@/lib/types/tag";
import type { Transaction } from "@/lib/types/transaction";
import {
  buildTransactionRowDetailData,
  formatTransactionTableDate,
  getTransactionDisplayName,
} from "@/lib/utils/transactionPageData";
import type { TransactionDeleteTarget } from "@/lib/utils/transactionDeleteFlow";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { TransactionRowDetails } from "@/components/transactions/TransactionRowDetails";

interface TransactionsExpandableRowProps {
  animationDelayMs: number;
  expanded: boolean;
  index: number;
  onDelete: (target: TransactionDeleteTarget) => void;
  onToggle: () => void;
  tags: Tag[];
  transaction: Transaction;
}

export function TransactionsExpandableRow({
  animationDelayMs,
  expanded,
  index,
  onDelete,
  onToggle,
  tags,
  transaction,
}: TransactionsExpandableRowProps) {
  const detail = buildTransactionRowDetailData(transaction);
  const isIncome = transaction.type === "income";

  return (
    <React.Fragment>
      <tr
        aria-expanded={expanded}
        onClick={onToggle}
        className={cn(
          "dashboard-row-reveal cursor-pointer transition-colors hover:bg-white/[0.025]",
          index % 2 === 0 ? "bg-white/[0.008]" : "bg-transparent",
          expanded && "bg-white/[0.03]"
        )}
        // Delay each row slightly so the live data keeps the playground's staged reveal.
        style={{ animationDelay: `${animationDelayMs}ms` }}
      >
        <td className="py-3 pr-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.06]">
            {isIncome ? (
              <ArrowDownRight className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5 text-red-400" />
            )}
          </div>
        </td>
        <td className="py-3 pr-4 font-medium text-white">
          {getTransactionDisplayName(transaction)}
        </td>
        <td className="py-3 pr-4">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: transaction.categoryColor || "#94A3B8",
              }}
            />
            {transaction.categoryName || "Uncategorized"}
          </span>
        </td>
        <td className="hidden py-3 pr-4 text-xs text-slate-500 sm:table-cell">
          {formatTransactionTableDate(transaction.date)}
        </td>
        <td
          className={cn(
            "py-3 text-right font-semibold tabular-nums",
            isIncome ? "text-emerald-400" : "text-red-400"
          )}
        >
          {formatMoney(transaction.amount, transaction.currency, {
            showSign: true,
          })}
        </td>
        <td className="py-3">
          <ChevronRight
            className={cn(
              "h-3.5 w-3.5 text-slate-500 transition-transform duration-200",
              expanded && "rotate-90"
            )}
          />
        </td>
      </tr>

      {expanded && (
        <tr>
          <td colSpan={6} className="border-b border-white/[0.04]">
            <TransactionRowDetails
              detail={detail}
              onDelete={onDelete}
              tags={tags}
              transaction={transaction}
            />
          </td>
        </tr>
      )}
    </React.Fragment>
  );
}
