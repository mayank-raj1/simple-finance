"use client";

import { useState, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useTags } from "@/lib/hooks/useTags";
import { useTransactionsScreenState } from "@/lib/hooks/useTransactionsScreenState";
import { cn } from "@/lib/utils";
import {
  cancelTransactionDelete,
  confirmTransactionDelete,
  failTransactionDelete,
  getTransactionDeleteDialogName,
  initialTransactionDeleteState,
  requestTransactionDelete,
  startTransactionDelete,
  type TransactionDeleteTarget,
} from "@/lib/utils/transactionDeleteFlow";
import {
  parseTransactionsPageTab,
  type TransactionsPageTab,
} from "@/lib/utils/recurringTransactionsData";
import { TransactionDeleteDialog } from "@/components/transactions/TransactionDeleteDialog";
import {
  RecurringTransactionsTabContent,
  useRecurringTransactionsTabState,
} from "@/components/transactions/RecurringTransactionsTab";
import { TransactionsTabContent } from "@/components/transactions/TransactionsTabContent";
import {
  TransactionsUnderlineTabs,
  type TransactionsUnderlineTabOption,
} from "@/components/transactions/TransactionsUnderlineTabs";
import { DashboardPageHeader } from "@/components/design-system";

export function TransactionsPageClient() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const transactionsState = useTransactionsScreenState();
  const recurringState = useRecurringTransactionsTabState({
    categories: transactionsState.categories,
    categoriesLoading: transactionsState.categoriesLoading,
  });
  const { tags } = useTags();
  const [deleteState, setDeleteState] = useState(initialTransactionDeleteState);

  const activeTab = useMemo(
    () => parseTransactionsPageTab(searchParams.get("tab")),
    [searchParams]
  );

  const tagsById = useMemo(
    () => new Map(tags.map((tag) => [tag.id, tag])),
    [tags]
  );

  const tabs = useMemo<readonly TransactionsUnderlineTabOption[]>(
    () => [
      {
        count: transactionsState.loading ? null : transactionsState.transactionCount,
        label: "Transactions",
        value: "transactions",
      },
      {
        count: recurringState.loading ? null : recurringState.recurring.length,
        label: "Recurring",
        value: "recurring",
      },
    ],
    [
      recurringState.loading,
      recurringState.recurring.length,
      transactionsState.loading,
      transactionsState.transactionCount,
    ]
  );

  const handleTabChange = (nextTab: TransactionsPageTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nextTab);

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleRequestDeleteTransaction = (target: TransactionDeleteTarget) => {
    setDeleteState(requestTransactionDelete(target));
  };

  const handleCancelDelete = () => {
    if (deleteState.pending) {
      return;
    }

    setDeleteState(cancelTransactionDelete());
  };

  const handleConfirmDelete = async () => {
    if (!deleteState.target) {
      return;
    }

    setDeleteState((current) => startTransactionDelete(current));

    try {
      await confirmTransactionDelete(
        deleteState.target,
        transactionsState.removeTransaction
      );
      setDeleteState(cancelTransactionDelete());
      toast.success("Transaction deleted");
    } catch {
      setDeleteState((current) => failTransactionDelete(current));
      toast.error("Failed to delete transaction");
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <DashboardPageHeader title="Activity" />

        <div data-tour="activity-tabs">
          <TransactionsUnderlineTabs
            activeTab={activeTab}
            onTabChange={handleTabChange}
            tabs={tabs}
          />
        </div>
      </div>

      <div
        key={activeTab}
        className={cn(
          "animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
        )}
      >
        {activeTab === "transactions" ? (
          <TransactionsTabContent
            onDeleteTransaction={handleRequestDeleteTransaction}
            state={transactionsState}
            tagsById={tagsById}
          />
        ) : (
          <RecurringTransactionsTabContent state={recurringState} />
        )}
      </div>

      <TransactionDeleteDialog
        open={deleteState.target !== null}
        pending={deleteState.pending}
        transactionName={getTransactionDeleteDialogName(deleteState.target)}
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
