"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useAccounts, useAccountTotals } from "@/lib/hooks/useAccounts";
import { useRecentTransactions, useMonthlyTotals } from "@/lib/hooks/useTransactions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SummaryCard,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { TransactionList } from "@/components/transactions/TransactionList";
import { AccountCard } from "@/components/accounts/AccountCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { NetWorthSection } from "@/components/networth/NetWorthSection";
import { TrendIndicator } from "@/components/shared/TrendIndicator";
import {
  Wallet,
  Plus,
  ArrowLeftRight,
  CreditCard,
  PiggyBank,
  Receipt,
} from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { userProfile } = useAuth();
  const { accounts, loading: accountsLoading } = useAccounts();
  const { totals } = useAccountTotals();
  const { transactions: recentTransactions, loading: txLoading } =
    useRecentTransactions(5);
  const now = new Date();
  const { totals: monthlyTotals } = useMonthlyTotals(
    now.getFullYear(),
    now.getMonth() + 1
  );

  const assets = accounts.filter(
    (a) => a.classification === "asset" && a.status === "active"
  );
  const liabilities = accounts.filter(
    (a) => a.classification === "liability" && a.status === "active"
  );

  const loading = accountsLoading || txLoading;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Welcome back, {userProfile?.displayName?.split(" ")[0] || "User"}
          </h1>
          <p className="text-secondary text-gray-400">
            Here&apos;s an overview of your finances
          </p>
        </div>
        <Button asChild variant="outline" size="maybe-md">
          <Link href="/accounts/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Account
          </Link>
        </Button>
      </div>

      {/* Net Worth Section with Chart */}
      <NetWorthSection />

      {/* Summary Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Assets"
          value={
            <MoneyDisplay amount={totals.assets} className="text-green-600" />
          }
          trend={
            assets.length > 0 && (
              <span className="text-xs text-secondary">
                {assets.length} {assets.length === 1 ? "account" : "accounts"}
              </span>
            )
          }
        />

        <SummaryCard
          title="Total Liabilities"
          value={
            <MoneyDisplay
              amount={totals.liabilities}
              className="text-red-600"
            />
          }
          trend={
            liabilities.length > 0 && (
              <span className="text-xs text-secondary">
                {liabilities.length}{" "}
                {liabilities.length === 1 ? "account" : "accounts"}
              </span>
            )
          }
        />

        <SummaryCard
          title="Monthly Income"
          value={
            <MoneyDisplay amount={monthlyTotals.income} className="text-primary" />
          }
          trend={
            <span className="text-xs text-secondary">This month</span>
          }
        />

        <SummaryCard
          title="Monthly Spending"
          value={
            <MoneyDisplay
              amount={monthlyTotals.expenses}
              className="text-primary"
            />
          }
          trend={
            monthlyTotals.income > 0 && (
              <TrendIndicator
                value={
                  ((monthlyTotals.income - monthlyTotals.expenses) /
                    monthlyTotals.income) *
                  100
                }
                size="sm"
                showIcon={false}
              />
            )
          }
        />
      </div>

      {/* Balance Sheet: Assets & Liabilities */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Assets */}
        <Card className="bg-container shadow-border-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-secondary/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-900/50">
                <PiggyBank className="h-5 w-5 text-green-400" />
              </div>
              <div>
                <CardTitle className="text-base">Assets</CardTitle>
                <CardDescription>
                  Checking, savings, and investments
                </CardDescription>
              </div>
            </div>
            <MoneyDisplay
              amount={totals.assets}
              className="text-lg font-semibold text-green-600"
            />
          </CardHeader>
          <CardContent className="pt-4">
            {assets.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No assets yet"
                description="Add your first account"
                action={{ label: "Add Account", href: "/accounts/new" }}
              />
            ) : (
              <div className="space-y-2">
                {assets.slice(0, 4).map((account) => (
                  <AccountCard key={account.id} account={account} />
                ))}
                {assets.length > 4 && (
                  <Button variant="ghost" className="w-full text-secondary" asChild>
                    <Link href="/accounts">
                      View all {assets.length} accounts
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Liabilities */}
        <Card className="bg-container shadow-border-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-secondary/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-900/50">
                <CreditCard className="h-5 w-5 text-red-400" />
              </div>
              <div>
                <CardTitle className="text-base">Liabilities</CardTitle>
                <CardDescription>Credit cards and loans</CardDescription>
              </div>
            </div>
            <MoneyDisplay
              amount={totals.liabilities}
              className="text-lg font-semibold text-red-600"
            />
          </CardHeader>
          <CardContent className="pt-4">
            {liabilities.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No liabilities tracked"
                description="Add a credit card to track"
                action={{ label: "Add Account", href: "/accounts/new" }}
              />
            ) : (
              <div className="space-y-2">
                {liabilities.slice(0, 4).map((account) => (
                  <AccountCard key={account.id} account={account} />
                ))}
                {liabilities.length > 4 && (
                  <Button variant="ghost" className="w-full text-secondary" asChild>
                    <Link href="/accounts">
                      View all {liabilities.length} accounts
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="bg-container shadow-border-xs">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-secondary/10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-800">
              <Receipt className="h-5 w-5 text-gray-400" />
            </div>
            <div>
              <CardTitle className="text-base">Recent Transactions</CardTitle>
              <CardDescription>Your latest financial activity</CardDescription>
            </div>
          </div>
          <Button variant="maybe-outline" size="sm" asChild>
            <Link href="/transactions">View All</Link>
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions yet"
              description="Add your first transaction"
              action={{ label: "Add Transaction", href: "/transactions/new" }}
            />
          ) : (
            <TransactionList transactions={recentTransactions} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
