"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, ArrowLeftRight, Search, Tags } from "lucide-react";
import Link from "next/link";
import { useTransactions, useMonthlyTotals } from "@/lib/hooks/useTransactions";
import { TransactionList } from "@/components/transactions/TransactionList";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { toast } from "sonner";
import { ImportButton } from "@/components/import/ImportButton";
import { TransactionCategoryManagerSheet } from "@/components/transactions/TransactionCategoryManagerSheet";

export default function TransactionsPage() {
  const [search, setSearch] = useState("");
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const { transactions, loading, removeTransaction, refetch } = useTransactions();
  const now = new Date();
  const { totals } = useMonthlyTotals(now.getFullYear(), now.getMonth() + 1);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) return;

    try {
      await removeTransaction(id);
      toast.success("Transaction deleted");
    } catch {
      toast.error("Failed to delete transaction");
    }
  };

  // Filter transactions by search
  const filteredTransactions = transactions.filter((tx) =>
    tx.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Transactions"
          description="View and manage your transactions"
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
        title="Transactions"
        description="View and manage your transactions"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCategoryManagerOpen(true)}>
              <Tags className="mr-2 h-4 w-4" />
              Manage Categories
            </Button>
            <ImportButton onComplete={refetch} />
            <Button asChild>
              <Link href="/transactions/new">
                <Plus className="mr-2 h-4 w-4" />
                Add Transaction
              </Link>
            </Button>
          </div>
        }
      />

      {/* Monthly Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Income This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={totals.income}
              className="text-2xl font-bold text-green-600"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Expenses This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={totals.expenses}
              className="text-2xl font-bold text-red-600"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Net This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={totals.net}
              className="text-2xl font-bold"
              colorCode
            />
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search transactions..."
          className="pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Transactions */}
      {transactions.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions yet"
              description="Add your first transaction to start tracking your spending"
              action={{ label: "Add Transaction", href: "/transactions/new" }}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <TransactionList
              transactions={filteredTransactions}
              onDelete={handleDelete}
            />
          </CardContent>
        </Card>
      )}

      <TransactionCategoryManagerSheet
        open={categoryManagerOpen}
        onOpenChange={setCategoryManagerOpen}
      />
    </div>
  );
}
