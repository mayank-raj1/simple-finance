"use client";

import Link from "next/link";
import { Edit3, Trash2 } from "lucide-react";
import type { Tag } from "@/lib/types/tag";
import type { Transaction } from "@/lib/types/transaction";
import type { TransactionRowDetailData } from "@/lib/utils/transactionPageData";
import {
  getTransactionDisplayName,
} from "@/lib/utils/transactionPageData";
import type { TransactionDeleteTarget } from "@/lib/utils/transactionDeleteFlow";
import { cn } from "@/lib/utils";
import { TagBadge } from "@/components/tags/TagBadge";
import { Button } from "@/components/ui/button";

interface TransactionRowDetailsProps {
  detail: TransactionRowDetailData;
  onDelete: (target: TransactionDeleteTarget) => void;
  tags: Tag[];
  transaction: Transaction;
}

export function TransactionRowDetails({
  detail,
  onDelete,
  tags,
  transaction,
}: TransactionRowDetailsProps) {
  return (
    <div
      className="dashboard-expand-in overflow-hidden bg-white/[0.01] shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]"
    >
      <div className="flex flex-col gap-6 px-4 py-5 pl-14 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-6 text-sm">
            {detail.items.map((item) => (
              <div key={item.label} className="min-w-[120px]">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                  {item.label}
                </p>
                <p
                  className={cn(
                    "mt-1 flex items-center gap-1.5 text-white",
                    item.tone === "positive" && "text-emerald-400",
                    item.tone === "negative" && "text-red-400"
                  )}
                >
                  {item.accentColor && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.accentColor }}
                    />
                  )}
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {(detail.note || tags.length > 0) && (
            <div className="flex flex-wrap gap-6 text-sm">
              {detail.note && (
                <div className="max-w-[280px]">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                    Note
                  </p>
                  <p className="mt-1 text-slate-300">{detail.note}</p>
                </div>
              )}
              {tags.length > 0 && (
                <div className="max-w-[280px]">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                    Tags
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <TagBadge key={tag.id} tag={tag} size="sm" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-2 sm:flex-col sm:items-end sm:pt-0">
          <Button asChild className="h-8 text-xs" variant="dashboard-pill">
            <Link href={`/transactions/${transaction.id}`}>
              <Edit3 className="h-3 w-3" />
              View details
            </Link>
          </Button>
          <Button
            type="button"
            onClick={() =>
              onDelete({
                id: transaction.id,
                name: getTransactionDisplayName(transaction),
              })
            }
            className="h-8 border border-red-500/10 bg-red-500/5 text-xs text-red-500 hover:bg-red-500/10 hover:text-red-400"
            variant="ghost"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
