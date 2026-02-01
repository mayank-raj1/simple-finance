"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { useAccounts } from "@/lib/hooks/useAccounts";
import { AccountList } from "@/components/accounts/AccountList";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { toast } from "sonner";

export default function AccountsPage() {
  const { accounts, loading, removeAccount } = useAccounts();

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this account?")) return;

    try {
      await removeAccount(id);
      toast.success("Account deleted");
    } catch (error) {
      toast.error("Failed to delete account");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Accounts"
          description="Manage your financial accounts"
        />
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts"
        description="Manage your financial accounts"
        actions={
          <Button asChild>
            <Link href="/accounts/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Account
            </Link>
          </Button>
        }
      />

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Wallet}
              title="No accounts yet"
              description="Add your first account to start tracking your finances"
              action={{ label: "Add Account", href: "/accounts/new" }}
            />
          </CardContent>
        </Card>
      ) : (
        <AccountList accounts={accounts} onDelete={handleDelete} />
      )}
    </div>
  );
}
