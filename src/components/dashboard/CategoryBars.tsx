"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getSpendingByCategory } from "@/lib/services/transactionService";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface CategorySpending {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  total: number;
}

export function CategoryBars() {
  const { user } = useAuth();
  const [data, setData] = useState<CategorySpending[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      if (!user) return;

      try {
        const now = new Date();
        const result = await getSpendingByCategory(
          user.uid,
          now.getFullYear(),
          now.getMonth() + 1
        );
        setData(result);
      } catch (err) {
        console.error("Failed to fetch spending by category:", err);
      } finally {
        setLoading(false);
      }
    }

    fetch();
  }, [user]);

  if (loading) {
    return (
      <Card className="bg-container shadow-border-xs">
        <CardHeader>
          <CardTitle className="text-base">Spending by Category</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse h-8 bg-gray-800 rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card className="bg-container shadow-border-xs">
        <CardHeader>
          <CardTitle className="text-base">Spending by Category</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-400 text-center py-4">
            No expenses this month
          </p>
        </CardContent>
      </Card>
    );
  }

  const maxAmount = data[0]?.total || 1;

  return (
    <Card className="bg-container shadow-border-xs">
      <CardHeader>
        <CardTitle className="text-base">Spending by Category</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {data.slice(0, 8).map((item) => {
            const percentage = (item.total / maxAmount) * 100;
            const displayAmount = (item.total / 100).toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
            });

            return (
              <div key={item.categoryId}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.categoryColor }}
                    />
                    <span className="text-sm text-gray-300">
                      {item.categoryName}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-gray-300">
                    {displayAmount}
                  </span>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: item.categoryColor,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
