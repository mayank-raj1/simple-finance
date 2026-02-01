"use client";

import { Suspense } from "react";
import { useTransactions } from "@/lib/hooks/useTransactions";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { PageHeader } from "@/components/shared/PageHeader";

function NewTransactionContent() {
  const { addTransaction } = useTransactions();

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Add Transaction"
        description="Record a new transaction"
      />
      <TransactionForm onSubmit={addTransaction} submitLabel="Add Transaction" />
    </div>
  );
}

export default function NewTransactionPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <NewTransactionContent />
    </Suspense>
  );
}
