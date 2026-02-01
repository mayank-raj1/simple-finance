"use client";

import { RecurringPattern } from "@/lib/types/recurring";
import { formatCurrencyAmount } from "@/lib/utils/currency";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, TrendingUp } from "lucide-react";

interface RecurringListProps {
  patterns: RecurringPattern[];
  currency?: string;
}

function getConfidenceBadge(confidence: number) {
  if (confidence >= 0.7) {
    return <Badge className="bg-green-500">High Confidence</Badge>;
  } else if (confidence >= 0.5) {
    return <Badge className="bg-yellow-500">Medium Confidence</Badge>;
  } else {
    return <Badge className="bg-orange-500">Low Confidence</Badge>;
  }
}

function formatFrequency(frequency: string): string {
  return frequency.charAt(0).toUpperCase() + frequency.slice(1);
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function RecurringList({ patterns, currency = "USD" }: RecurringListProps) {
  if (patterns.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <CalendarClock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No Recurring Transactions Found</h3>
          <p className="text-muted-foreground">
            We need at least 3 similar transactions to detect a recurring pattern.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {patterns.map((pattern, index) => (
        <Card key={index}>
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-lg font-semibold">{pattern.merchantName}</h3>
                  {getConfidenceBadge(pattern.confidence)}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Average Amount</p>
                    <p className="text-base font-semibold">
                      {formatCurrencyAmount(pattern.averageAmount, currency)}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Frequency</p>
                    <p className="text-base font-semibold flex items-center gap-1">
                      <TrendingUp className="h-4 w-4" />
                      {formatFrequency(pattern.frequency)}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Last Transaction</p>
                    <p className="text-base font-semibold">{formatDate(pattern.lastDate)}</p>
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Next Expected</p>
                    <p className="text-base font-semibold text-blue-600">
                      {formatDate(pattern.nextExpected)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Based on {pattern.transactionCount} transaction
                    {pattern.transactionCount !== 1 ? "s" : ""}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
