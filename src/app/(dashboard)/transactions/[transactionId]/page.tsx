"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/lib/hooks/useCategories";
import {
  deleteTransaction,
  getTransaction,
  updateTransactionMerchantDetails,
} from "@/lib/services/transactionService";
import { cleanupMerchantRequest } from "@/lib/services/aiImportClientService";
import { Transaction } from "@/lib/types/transaction";
import {
  cancelTransactionDelete,
  confirmTransactionDelete,
  failTransactionDelete,
  getTransactionDeleteDialogName,
  initialTransactionDeleteState,
  requestTransactionDelete,
  startTransactionDelete,
} from "@/lib/utils/transactionDeleteFlow";
import { getTransactionDisplayName } from "@/lib/utils/transactionPageData";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TransactionDeleteDialog } from "@/components/transactions/TransactionDeleteDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";

export default function TransactionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { categories } = useCategories();

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rawDescription, setRawDescription] = useState("");
  const [cleanedMerchant, setCleanedMerchant] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("none");
  const [deleteState, setDeleteState] = useState(initialTransactionDeleteState);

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
        setRawDescription(data.rawDescription || data.name);
        setCleanedMerchant(data.cleanedMerchant || data.name);
        setSelectedCategoryId(data.categoryId || "none");
      } catch (error) {
        console.error("Failed to fetch transaction:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [router, transactionId, user]);

  const handleRequestDelete = () => {
    if (!transaction) {
      return;
    }

    setDeleteState(
      requestTransactionDelete({
        id: transaction.id,
        name: getTransactionDisplayName(transaction),
      })
    );
  };

  const handleCancelDelete = () => {
    if (deleteState.pending) {
      return;
    }
    setDeleteState(cancelTransactionDelete());
  };

  const handleDelete = async () => {
    if (!user) return;
    if (!deleteState.target) return;

    setDeleteState((current) => startTransactionDelete(current));

    try {
      await confirmTransactionDelete(deleteState.target, (transactionId) =>
        deleteTransaction(user.uid, transactionId)
      );
      setDeleteState(cancelTransactionDelete());
      toast.success("Transaction deleted");
      router.push("/transactions");
    } catch {
      setDeleteState((current) => failTransactionDelete(current));
      toast.error("Failed to delete transaction");
    }
  };

  const handleSaveMerchant = async () => {
    if (!user || !transaction) return;
    if (!cleanedMerchant.trim()) {
      toast.error("Cleaned merchant name is required.");
      return;
    }

    try {
      setSaving(true);
      const nextCategoryId = selectedCategoryId === "none" ? null : selectedCategoryId;
      const selectedCategory = categories.find((category) => category.id === nextCategoryId);
      await updateTransactionMerchantDetails(user.uid, transaction.id, {
        rawDescription: rawDescription.trim(),
        cleanedMerchant: cleanedMerchant.trim(),
        categoryId: nextCategoryId,
        categoryName: selectedCategory?.name || null,
        categoryColor: selectedCategory?.color || null,
      });

      await cleanupMerchantRequest({
        userId: user.uid,
        rawDescription: rawDescription.trim(),
        overrideCleanedName: cleanedMerchant.trim(),
        categoryId: nextCategoryId,
      });

      setTransaction((prev) =>
        prev
          ? {
              ...prev,
              rawDescription: rawDescription.trim(),
              cleanedMerchant: cleanedMerchant.trim(),
              name: cleanedMerchant.trim(),
              categoryId: nextCategoryId || undefined,
              categoryName: selectedCategory?.name || undefined,
              categoryColor: selectedCategory?.color || undefined,
              categorizationSource: "manual",
              categorizationTier: "green",
              categorizationConfidence: 1,
            }
          : prev
      );

      toast.success("Merchant details and mapping updated.");
    } catch (error) {
      console.error("Failed to update merchant details", error);
      toast.error("Failed to update merchant details.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndApplyToSimilar = async () => {
    if (!user || !transaction) return;
    if (!cleanedMerchant.trim()) {
      toast.error("Cleaned merchant name is required.");
      return;
    }

    try {
      setSaving(true);
      const nextCategoryId = selectedCategoryId === "none" ? null : selectedCategoryId;
      const selectedCategory = categories.find((category) => category.id === nextCategoryId);
      await updateTransactionMerchantDetails(user.uid, transaction.id, {
        rawDescription: rawDescription.trim(),
        cleanedMerchant: cleanedMerchant.trim(),
        categoryId: nextCategoryId,
        categoryName: selectedCategory?.name || null,
        categoryColor: selectedCategory?.color || null,
      });

      const result = await cleanupMerchantRequest({
        userId: user.uid,
        rawDescription: rawDescription.trim(),
        overrideCleanedName: cleanedMerchant.trim(),
        categoryId: nextCategoryId,
        applyToExistingTransactions: true,
      });

      setTransaction((prev) =>
        prev
          ? {
              ...prev,
              rawDescription: rawDescription.trim(),
              cleanedMerchant: cleanedMerchant.trim(),
              name: cleanedMerchant.trim(),
              categoryId: nextCategoryId || undefined,
              categoryName: selectedCategory?.name || undefined,
              categoryColor: selectedCategory?.color || undefined,
              categorizationSource: "manual",
              categorizationTier: "green",
              categorizationConfidence: 1,
            }
          : prev
      );

      toast.success(
        result.affectedTransactions
          ? `Updated ${result.affectedTransactions} matching transactions.`
          : "Merchant override saved."
      );
    } catch (error) {
      console.error("Failed applying merchant override", error);
      toast.error("Failed to apply merchant override.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!transaction) {
    return null;
  }

  const isIncome = transaction.type === "income";
  const date = transaction.date.toDate();
  const categoryOptions = categories.filter(
    (category) =>
      category.isActive &&
      category.classification === (isIncome ? "income" : "expense")
  );

  return (
    <div className="space-y-6 max-w-3xl">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/transactions">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Transactions
        </Link>
      </Button>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div
                className={`h-14 w-14 rounded-full flex items-center justify-center ${
                  isIncome ? "bg-success-soft" : "bg-danger-soft"
                }`}
              >
                {isIncome ? (
                  <ArrowDownRight className="h-7 w-7 text-success" />
                ) : (
                  <ArrowUpRight className="h-7 w-7 text-danger" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold">{transaction.cleanedMerchant || transaction.name}</h1>
                <p className="text-muted-foreground">{format(date, "EEEE, MMMM d, yyyy")}</p>
              </div>
            </div>
            <MoneyDisplay
              amount={transaction.amount}
              className={`text-3xl font-bold ${isIncome ? "text-success" : "text-danger"}`}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Merchant Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="raw-description">Raw Description</Label>
              <Input
                id="raw-description"
                value={rawDescription}
                onChange={(event) => setRawDescription(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cleaned-merchant">Cleaned Merchant</Label>
              <Input
                id="cleaned-merchant"
                value={cleanedMerchant}
                onChange={(event) => setCleanedMerchant(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="transaction-category">Category</Label>
            <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
              <SelectTrigger id="transaction-category" className="max-w-sm">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Uncategorized</SelectItem>
                {categoryOptions.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              Confidence: {(transaction.categorizationConfidence || 0).toFixed(2)}
            </span>
            {transaction.categorizationSource && <span>Source: {transaction.categorizationSource}</span>}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSaveMerchant} disabled={saving}>
              <Save className="mr-2 h-4 w-4" />
              Save This Transaction
            </Button>
            <Button variant="outline" onClick={handleSaveAndApplyToSimilar} disabled={saving}>
              Save And Apply To Similar
            </Button>
          </div>
        </CardContent>
      </Card>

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
              <p className="font-medium">{transaction.importSourceName || "-"}</p>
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

      <div className="flex gap-2">
        <Button
          variant="destructive"
          onClick={handleRequestDelete}
          disabled={deleteState.pending}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Transaction
        </Button>
      </div>

      <TransactionDeleteDialog
        open={deleteState.target !== null}
        pending={deleteState.pending}
        transactionName={getTransactionDeleteDialogName(deleteState.target)}
        onCancel={handleCancelDelete}
        onConfirm={handleDelete}
      />
    </div>
  );
}
