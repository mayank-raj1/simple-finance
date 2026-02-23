"use client";

import Link from "next/link";
import { Transaction } from "@/lib/types/transaction";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TagBadge } from "@/components/tags/TagBadge";
import { useTags } from "@/lib/hooks/useTags";
import { format } from "date-fns";
import { MoreHorizontal, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

interface TransactionRowProps {
  transaction: Transaction;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export function TransactionRow({
  transaction,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const isIncome = transaction.type === "income";
  const date = transaction.date.toDate();
  const { tags } = useTags();
  const displayMerchant = transaction.cleanedMerchant || transaction.name;
  const rawDescription =
    transaction.rawDescription && transaction.rawDescription !== displayMerchant
      ? transaction.rawDescription
      : null;

  const transactionTags = tags.filter((tag) =>
    transaction.tagIds.includes(tag.id)
  );

  return (
    <div className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors group">
      {/* Icon */}
      <div
        className={`h-10 w-10 rounded-full flex items-center justify-center ${
          isIncome ? "bg-green-900/50" : "bg-red-900/50"
        }`}
      >
        {isIncome ? (
          <ArrowDownRight className="h-5 w-5 text-green-400" />
        ) : (
          <ArrowUpRight className="h-5 w-5 text-red-400" />
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Link
            href={`/transactions/${transaction.id}`}
            className="font-medium text-primary hover:underline"
            title={rawDescription || undefined}
          >
            {displayMerchant}
          </Link>
          {transaction.categorizationTier && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                transaction.categorizationTier === "green"
                  ? "bg-green-500/20 text-green-500"
                  : transaction.categorizationTier === "yellow"
                    ? "bg-amber-500/20 text-amber-500"
                    : "bg-red-500/20 text-red-500"
              }`}
            >
              {transaction.categorizationTier}
            </span>
          )}
        </div>
        {rawDescription && (
          <p className="truncate text-xs text-gray-500" title={rawDescription}>
            Raw: {rawDescription}
          </p>
        )}
        <div className="flex items-center gap-2 text-sm text-gray-400 flex-wrap">
          {transaction.categoryName && (
            <span
              className="inline-flex items-center gap-1"
              style={{ color: transaction.categoryColor }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: transaction.categoryColor }}
              />
              {transaction.categoryName}
            </span>
          )}
          {transaction.importSourceName && (
            <>
              {transaction.categoryName && <span>·</span>}
              <span className="text-gray-500">{transaction.importSourceName}</span>
            </>
          )}
          {transactionTags.length > 0 && (
            <>
              {(transaction.categoryName || transaction.importSourceName) && (
                <span>·</span>
              )}
              <div className="flex gap-1 flex-wrap">
                {transactionTags.map((tag) => (
                  <TagBadge key={tag.id} tag={tag} size="sm" />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Amount */}
      <div className="text-right">
        <MoneyDisplay
          amount={transaction.amount}
          className={`font-semibold ${
            isIncome ? "text-green-600" : "text-red-600"
          }`}
          showSign
        />
        <p className="text-xs text-gray-400">
          {format(date, "h:mm a")}
        </p>
      </div>

      {/* Actions */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/transactions/${transaction.id}`}>View Details</Link>
          </DropdownMenuItem>
          {onEdit && (
            <DropdownMenuItem onClick={() => onEdit(transaction.id)}>
              Edit
            </DropdownMenuItem>
          )}
          {onDelete && (
            <DropdownMenuItem
              className="text-red-600"
              onClick={() => onDelete(transaction.id)}
            >
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
