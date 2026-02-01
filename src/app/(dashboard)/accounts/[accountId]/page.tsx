"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getAccount } from "@/lib/services/accountService";
import { getTransactions } from "@/lib/services/transactionService";
import { Account } from "@/lib/types/account";
import { Transaction } from "@/lib/types/transaction";
import { ACCOUNT_TYPES } from "@/lib/types/account";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TransactionList } from "@/components/transactions/TransactionList";
import { EmptyState } from "@/components/shared/EmptyState";
import { ArrowLeft, Edit, Plus, ArrowLeftRight, Wallet, PiggyBank, CreditCard, Banknote } from "lucide-react";
import Link from "next/link";

const iconMap = {
  wallet: Wallet,
  "piggy-bank": PiggyBank,
  "credit-card": CreditCard,
  banknote: Banknote,
};

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const accountId = params.accountId as string;

  useEffect(() => {
    async function fetchData() {
      if (!user || !accountId) return;

      try {
        const [accountData, txData] = await Promise.all([
          getAccount(user.uid, accountId),
          getTransactions(user.uid, { accountId }),
        ]);

        if (!accountData) {
          router.push("/accounts");
          return;
        }

        setAccount(accountData);
        setTransactions(txData);
      } catch (error) {
        console.error("Failed to fetch account:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [user, accountId, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!account) {
    return null;
  }

  const accountType = ACCOUNT_TYPES[account.type];
  const IconComponent = iconMap[accountType.icon as keyof typeof iconMap] || Wallet;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/accounts">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Accounts
        </Link>
      </Button>

      {/* Account Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div
                className="h-14 w-14 rounded-full flex items-center justify-center"
                style={{ backgroundColor: `${account.color}20` }}
              >
                <IconComponent
                  className="h-7 w-7"
                  style={{ color: account.color }}
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold">{account.name}</h1>
                <p className="text-muted-foreground">{accountType.label}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Current Balance</p>
              <MoneyDisplay
                amount={account.balance}
                className="text-3xl font-bold"
                colorCode={account.classification === "liability"}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2">
        <Button asChild>
          <Link href={`/transactions/new?accountId=${accountId}`}>
            <Plus className="mr-2 h-4 w-4" />
            Add Transaction
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/accounts/${accountId}/edit`}>
            <Edit className="mr-2 h-4 w-4" />
            Edit Account
          </Link>
        </Button>
      </div>

      {/* Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions"
              description="Add your first transaction to this account"
              action={{
                label: "Add Transaction",
                href: `/transactions/new?accountId=${accountId}`,
              }}
            />
          ) : (
            <TransactionList transactions={transactions} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
