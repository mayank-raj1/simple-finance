"use client";

import Link from "next/link";
import { Transaction } from "@/lib/types/transaction";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TagBadge } from "@/components/tags/TagBadge";
import { useTags } from "@/lib/hooks/useTags";
import { MoreHorizontal, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  DARK_CARD_SURFACE,
  getAccessibleAccentStyles,
} from "@/lib/utils/colorContrast";
import { getTransactionDisplayName } from "@/lib/utils/transactionPageData";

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
  const { tags } = useTags();
  const displayMerchant = getTransactionDisplayName(transaction);
  const categoryAccent = getAccessibleAccentStyles(
    transaction.categoryColor || "#9E9E9E",
    DARK_CARD_SURFACE
  );
  const transactionTags = tags.filter((tag) =>
    transaction.tagIds.includes(tag.id)
  );

  return (
    <div className="group flex items-center gap-3 rounded-xl px-1 py-2.5 transition-colors hover:bg-white/[0.03]">
      {/* Icon */}
      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.02]">
        {isIncome ? (
          <ArrowDownRight className="h-4 w-4 text-success" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-danger" />
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Link
            href={`/transactions/${transaction.id}`}
            className="truncate text-sm font-medium text-primary transition-colors hover:text-white"
          >
            {displayMerchant}
          </Link>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-400">
          {transaction.categoryName && (
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5"
              style={{
                color: categoryAccent.color,
                borderColor: categoryAccent.borderColor,
                backgroundColor: categoryAccent.backgroundColor,
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: categoryAccent.dotColor }}
              />
              {transaction.categoryName}
            </span>
          )}
          {transaction.importSourceName && (
            <>
              {transaction.categoryName && <span>·</span>}
              <span className="text-tertiary">{transaction.importSourceName}</span>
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
          className={`text-sm font-semibold ${isIncome ? "text-success" : "text-danger"}`}
          showSign
        />
      </div>

      {/* Actions */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 opacity-100 text-white/60 transition-opacity hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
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
              variant="destructive"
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
