"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getTransaction, deleteTransaction } from "@/lib/services/transactionService";
import { Transaction } from "@/lib/types/transaction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { ArrowLeft, Trash2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { toast } from "sonner";

export default function TransactionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  const transactionId = params.transactionId as string;

  useEffect(() => {
    async function fetchData() {
      if (!user || !transactionId) return;

      try {
        const data = await getTransaction(user.uid, transactionId);
        if (!data) {
          router.push("/transactions");
          return;
        }
        setTransaction(data);
      } catch (error) {
        console.error("Failed to fetch transaction:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [user, transactionId, router]);

  const handleDelete = async () => {
    if (!user || !transaction) return;
    if (!confirm("Are you sure you want to delete this transaction?")) return;

    try {
      await deleteTransaction(user.uid, transaction.id);
      toast.success("Transaction deleted");
      router.push("/transactions");
    } catch (error) {
      toast.error("Failed to delete transaction");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!transaction) {
    return null;
  }

  const isIncome = transaction.type === "income";
  const date = transaction.date.toDate();

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Back Button */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/transactions">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Transactions
        </Link>
      </Button>

      {/* Transaction Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div
                className={`h-14 w-14 rounded-full flex items-center justify-center ${
                  isIncome ? "bg-green-900/50" : "bg-red-900/50"
                }`}
              >
                {isIncome ? (
                  <ArrowDownRight className="h-7 w-7 text-green-400" />
                ) : (
                  <ArrowUpRight className="h-7 w-7 text-red-400" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold">{transaction.name}</h1>
                <p className="text-muted-foreground">
                  {format(date, "EEEE, MMMM d, yyyy")}
                </p>
              </div>
            </div>
            <MoneyDisplay
              amount={transaction.amount}
              className={`text-3xl font-bold ${
                isIncome ? "text-green-600" : "text-red-600"
              }`}
            />
          </div>
        </CardContent>
      </Card>

      {/* Details */}
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Type</p>
              <p className="font-medium">{isIncome ? "Income" : "Expense"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Date</p>
              <p className="font-medium">{format(date, "MMM d, yyyy")}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Import Source</p>
              <p className="font-medium">{transaction.importSourceName || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Category</p>
              <p className="font-medium flex items-center gap-2">
                {transaction.categoryName ? (
                  <>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: transaction.categoryColor }}
                    />
                    {transaction.categoryName}
                  </>
                ) : (
                  "Uncategorized"
                )}
              </p>
            </div>
          </div>

          {transaction.notes && (
            <div>
              <p className="text-sm text-muted-foreground">Notes</p>
              <p className="font-medium">{transaction.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2">
        <Button variant="destructive" onClick={handleDelete}>
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Transaction
        </Button>
      </div>
    </div>
  );
}
