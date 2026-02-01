"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getTransactions } from "@/lib/services/transactionService";
import { detectRecurringTransactions, calculateMonthlyRecurring } from "@/lib/services/recurringService";
import { RecurringPattern } from "@/lib/types/recurring";
import { RecurringList } from "@/components/recurring/RecurringList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatCurrencyAmount } from "@/lib/utils/currency";
import { CalendarClock, TrendingUp, Loader2 } from "lucide-react";

export default function RecurringPage() {
  const { user } = useAuth();
  const [patterns, setPatterns] = useState<RecurringPattern[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupedPatterns, setGroupedPatterns] = useState<{
    weekly: RecurringPattern[];
    biweekly: RecurringPattern[];
    monthly: RecurringPattern[];
    yearly: RecurringPattern[];
  }>({
    weekly: [],
    biweekly: [],
    monthly: [],
    yearly: [],
  });

  useEffect(() => {
    async function fetchAndDetect() {
      if (!user) return;

      try {
        setLoading(true);

        // Fetch last 6 months of transactions for pattern detection
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const transactions = await getTransactions(
          user.uid,
          { startDate: sixMonthsAgo },
          1000 // Get up to 1000 transactions
        );

        const detected = detectRecurringTransactions(transactions);
        setPatterns(detected);

        // Group by frequency
        setGroupedPatterns({
          weekly: detected.filter((p) => p.frequency === "weekly"),
          biweekly: detected.filter((p) => p.frequency === "biweekly"),
          monthly: detected.filter((p) => p.frequency === "monthly"),
          yearly: detected.filter((p) => p.frequency === "yearly"),
        });
      } catch (error) {
        console.error("Failed to detect recurring transactions:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchAndDetect();
  }, [user]);

  const totalMonthlyRecurring = calculateMonthlyRecurring(patterns);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Recurring Transactions</h1>
        <p className="text-muted-foreground mt-2">
          Automatically detected subscriptions and recurring expenses
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Patterns</CardTitle>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{patterns.length}</div>
            <p className="text-xs text-muted-foreground">Detected recurring expenses</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Recurring</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrencyAmount(totalMonthlyRecurring, "USD")}
            </div>
            <p className="text-xs text-muted-foreground">Estimated monthly total</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Most Common</CardTitle>
            <Badge variant="outline">
              {groupedPatterns.monthly.length > 0
                ? "Monthly"
                : groupedPatterns.weekly.length > 0
                ? "Weekly"
                : groupedPatterns.biweekly.length > 0
                ? "Biweekly"
                : "Yearly"}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{groupedPatterns.monthly.length}</div>
            <p className="text-xs text-muted-foreground">Monthly subscriptions</p>
          </CardContent>
        </Card>
      </div>

      {/* Grouped by Frequency */}
      <div className="space-y-8">
        {groupedPatterns.monthly.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-xl font-semibold">Monthly</h2>
              <Badge variant="outline">{groupedPatterns.monthly.length}</Badge>
            </div>
            <RecurringList patterns={groupedPatterns.monthly} />
          </div>
        )}

        {groupedPatterns.weekly.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold">Weekly</h2>
                <Badge variant="outline">{groupedPatterns.weekly.length}</Badge>
              </div>
              <RecurringList patterns={groupedPatterns.weekly} />
            </div>
          </>
        )}

        {groupedPatterns.biweekly.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold">Biweekly</h2>
                <Badge variant="outline">{groupedPatterns.biweekly.length}</Badge>
              </div>
              <RecurringList patterns={groupedPatterns.biweekly} />
            </div>
          </>
        )}

        {groupedPatterns.yearly.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold">Yearly</h2>
                <Badge variant="outline">{groupedPatterns.yearly.length}</Badge>
              </div>
              <RecurringList patterns={groupedPatterns.yearly} />
            </div>
          </>
        )}
      </div>

      {/* Empty State */}
      {patterns.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <CalendarClock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No Recurring Transactions Found</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              We analyze your transaction history to detect recurring patterns. Add more
              transactions over time to see subscriptions and recurring expenses here.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
