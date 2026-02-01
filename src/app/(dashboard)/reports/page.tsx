"use client";

import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { SpendingDonut } from "@/components/charts/SpendingDonut";
import { useTransactions, useMonthlyTotals } from "@/lib/hooks/useTransactions";
import { useCategories } from "@/lib/hooks/useCategories";
import { BarChart3, TrendingUp, TrendingDown, ArrowLeftRight } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";

export default function ReportsPage() {
  const now = new Date();
  const { transactions, loading: txLoading } = useTransactions();
  const { categories, loading: catLoading } = useCategories();
  const { totals: monthlyTotals } = useMonthlyTotals(now.getFullYear(), now.getMonth() + 1);

  // Calculate spending by category
  const spendingByCategory = useMemo(() => {
    const categoryTotals: Record<string, { name: string; value: number; color: string }> = {};

    transactions.forEach((tx) => {
      // Only count expenses (positive amounts)
      if (tx.amount <= 0) return;
      if (tx.excluded) return;

      const categoryId = tx.categoryId || "uncategorized";
      const category = categories.find((c) => c.id === categoryId);

      if (!categoryTotals[categoryId]) {
        categoryTotals[categoryId] = {
          name: category?.name || "Uncategorized",
          value: 0,
          color: category?.color || "#94A3B8",
        };
      }

      categoryTotals[categoryId].value += tx.amount;
    });

    return Object.values(categoryTotals)
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [transactions, categories]);

  // Top spending categories
  const topCategories = spendingByCategory.slice(0, 5);

  const loading = txLoading || catLoading;

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reports"
          description="Analyze your spending and income"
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
        title="Reports"
        description="Analyze your spending and income"
      />

      {/* Monthly Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Income</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={monthlyTotals.income}
              className="text-2xl font-bold text-green-600"
            />
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={monthlyTotals.expenses}
              className="text-2xl font-bold text-red-600"
            />
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={monthlyTotals.net}
              className="text-2xl font-bold"
              colorCode
            />
            <p className="text-xs text-muted-foreground">
              {monthlyTotals.net >= 0 ? "Saved" : "Overspent"} this month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Spending by Category */}
        <Card>
          <CardHeader>
            <CardTitle>Spending by Category</CardTitle>
            <CardDescription>Where your money goes</CardDescription>
          </CardHeader>
          <CardContent>
            {spendingByCategory.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No spending data"
                description="Add expense transactions to see your spending breakdown"
              />
            ) : (
              <SpendingDonut data={spendingByCategory} />
            )}
          </CardContent>
        </Card>

        {/* Top Categories */}
        <Card>
          <CardHeader>
            <CardTitle>Top Spending Categories</CardTitle>
            <CardDescription>Your biggest expense areas</CardDescription>
          </CardHeader>
          <CardContent>
            {topCategories.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No categories yet"
                description="Start tracking expenses to see top categories"
              />
            ) : (
              <div className="space-y-4">
                {topCategories.map((category, index) => {
                  const percentage =
                    monthlyTotals.expenses > 0
                      ? (category.value / monthlyTotals.expenses) * 100
                      : 0;

                  return (
                    <div key={category.name} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-semibold text-muted-foreground">
                            {index + 1}.
                          </span>
                          <div
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: category.color }}
                          />
                          <span className="font-medium">{category.name}</span>
                        </div>
                        <MoneyDisplay
                          amount={category.value}
                          className="font-semibold"
                        />
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: category.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction Summary</CardTitle>
          <CardDescription>Overview of your activity</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold">{transactions.length}</p>
              <p className="text-sm text-muted-foreground">Total Transactions</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold">
                {transactions.filter((t) => t.amount < 0).length}
              </p>
              <p className="text-sm text-muted-foreground">Income Transactions</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold">
                {transactions.filter((t) => t.amount > 0).length}
              </p>
              <p className="text-sm text-muted-foreground">Expense Transactions</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
