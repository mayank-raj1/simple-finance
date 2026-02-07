"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRecentTransactions } from "@/lib/hooks/useTransactions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionList } from "@/components/transactions/TransactionList";
import { EmptyState } from "@/components/shared/EmptyState";
import { IncomeDisplay } from "@/components/dashboard/IncomeDisplay";
import { SpendingSummary } from "@/components/dashboard/SpendingSummary";
import { CategoryBars } from "@/components/dashboard/CategoryBars";
import {
  Plus,
  ArrowLeftRight,
  Receipt,
} from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { userProfile } = useAuth();
  const { transactions: recentTransactions, loading } =
    useRecentTransactions(5);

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
            Here&apos;s where your money went this month
          </p>
        </div>
        <Button asChild variant="outline" size="maybe-md">
          <Link href="/transactions/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Transaction
          </Link>
        </Button>
      </div>

      {/* Monthly Income */}
      <IncomeDisplay />

      {/* Spending Summary Cards */}
      <SpendingSummary />

      {/* Category Bars */}
      <CategoryBars />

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
