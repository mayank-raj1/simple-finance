"use client";

import { useAccounts } from "@/lib/hooks/useAccounts";
import { AccountForm } from "@/components/accounts/AccountForm";
import { PageHeader } from "@/components/shared/PageHeader";

export default function NewAccountPage() {
  const { addAccount } = useAccounts();

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Add Account"
        description="Create a new financial account"
      />
      <AccountForm onSubmit={addAccount} submitLabel="Create Account" />
    </div>
  );
}
