"use client";

import Link from "next/link";
import { Transaction } from "@/lib/types/transaction";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TagBadge } from "@/components/tags/TagBadge";
import { useTags } from "@/lib/hooks/useTags";
import { format } from "date-fns";
import { MoreHorizontal, ArrowUpRight, ArrowDownRight, ArrowLeftRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
  const isIncome = transaction.amount < 0;
  const date = transaction.date.toDate();
  const { tags } = useTags();

  // Get tags for this transaction
  const transactionTags = tags.filter((tag) =>
    transaction.tagIds.includes(tag.id)
  );

  return (
    <div className={`flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors group ${transaction.isTransfer ? "bg-blue-900/20" : ""}`}>
      {/* Icon */}
      <div
        className={`h-10 w-10 rounded-full flex items-center justify-center ${
          transaction.isTransfer
            ? "bg-blue-900/50"
            : isIncome
            ? "bg-green-900/50"
            : "bg-red-900/50"
        }`}
      >
        {transaction.isTransfer ? (
          <ArrowLeftRight className="h-5 w-5 text-blue-400" />
        ) : isIncome ? (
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
          >
            {transaction.name}
          </Link>
          {transaction.isTransfer && transaction.linkedTransactionId && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-blue-900/50 text-blue-400 rounded-full">
                    <ArrowLeftRight className="h-3 w-3" />
                    Transfer
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Linked to another account</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400 flex-wrap">
          {transaction.accountName && <span>{transaction.accountName}</span>}
          {transaction.categoryName && !transaction.isTransfer && (
            <>
              <span>•</span>
              <span
                className="inline-flex items-center gap-1"
                style={{ color: transaction.categoryColor }}
              >
                {transaction.categoryName}
              </span>
            </>
          )}
          {transactionTags.length > 0 && (
            <>
              {(transaction.accountName || transaction.categoryName) && (
                <span>•</span>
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
          amount={Math.abs(transaction.amount)}
          className={`font-semibold ${
            transaction.isTransfer
              ? "text-blue-600"
              : isIncome
              ? "text-green-600"
              : "text-red-600"
          }`}
          showSign={!transaction.isTransfer}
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
