"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useAccounts } from "@/lib/hooks/useAccounts";
import { useCategories } from "@/lib/hooks/useCategories";
import { useRules } from "@/lib/hooks/useRules";
import { ParsedTransaction } from "@/lib/types/import";
import { ImportUploader } from "@/components/import/ImportUploader";
import { ImportPreview } from "@/components/import/ImportPreview";
import { createBulkTransactions } from "@/lib/services/transactionService";
import { applyRules } from "@/lib/utils/ruleEngine";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";

type Step = "upload" | "preview" | "complete";

export default function ImportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const { rules } = useRules();

  const [step, setStep] = useState<Step>("upload");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  const handleParse = (parsedTransactions: ParsedTransaction[]) => {
    // Apply rules to each parsed transaction
    const transactionsWithRules = parsedTransactions.map((transaction) => {
      const ruleResults = applyRules(
        {
          name: transaction.name,
          amount: Math.abs(transaction.amount), // Use absolute value for rule matching
          accountId: selectedAccountId,
        },
        rules
      );

      // Apply rule results to transaction
      const hadCategory = !!transaction.categoryId;
      const newCategoryId = ruleResults.categoryId || transaction.categoryId;

      return {
        ...transaction,
        categoryId: newCategoryId,
        ruleApplied: !hadCategory && !!ruleResults.categoryId, // Mark if rule applied category
        // Note: tagIds would need to be added to ParsedTransaction type to support tags
      };
    });

    setTransactions(transactionsWithRules);
    setStep("preview");

    // Show notification if rules were applied
    const appliedRulesCount = transactionsWithRules.filter(t => t.ruleApplied).length;
    if (appliedRulesCount > 0) {
      toast.success(`Applied rules to ${appliedRulesCount} transaction${appliedRulesCount !== 1 ? 's' : ''}`);
    }
  };

  const handleUpdate = (id: string, updates: Partial<ParsedTransaction>) => {
    setTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  };

  const handleRemove = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleImport = async () => {
    if (!user || !selectedAccountId) {
      toast.error("Please select an account");
      return;
    }

    const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
    if (!selectedAccount) {
      toast.error("Account not found");
      return;
    }

    try {
      setLoading(true);
      const result = await createBulkTransactions(
        user.uid,
        selectedAccountId,
        transactions,
        selectedAccount.name
      );

      setImportedCount(result.imported);
      setStep("complete");
      toast.success(`Successfully imported ${result.imported} transactions`);
    } catch (error) {
      console.error("Error importing transactions:", error);
      toast.error("Failed to import transactions");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setTransactions([]);
    setStep("upload");
  };

  const handleStartNew = () => {
    setTransactions([]);
    setSelectedAccountId("");
    setImportedCount(0);
    setStep("upload");
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/transactions"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Transactions
        </Link>
        <h1 className="text-3xl font-bold text-white">
          Import Transactions
        </h1>
        <p className="text-gray-400 mt-2">
          Upload a CSV file to import transactions into your account
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-8">
        <div className="flex items-center gap-4">
          <div
            className={`flex items-center gap-2 ${
              step === "upload"
                ? "text-primary"
                : "text-gray-600"
            }`}
          >
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                step === "upload"
                  ? "border-primary bg-primary text-white"
                  : "border-gray-600"
              }`}
            >
              1
            </div>
            <span className="font-medium">Upload</span>
          </div>
          <div className="flex-1 h-px bg-gray-600" />
          <div
            className={`flex items-center gap-2 ${
              step === "preview"
                ? "text-primary"
                : "text-gray-600"
            }`}
          >
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                step === "preview"
                  ? "border-primary bg-primary text-white"
                  : "border-gray-600"
              }`}
            >
              2
            </div>
            <span className="font-medium">Preview</span>
          </div>
          <div className="flex-1 h-px bg-gray-600" />
          <div
            className={`flex items-center gap-2 ${
              step === "complete"
                ? "text-primary"
                : "text-gray-600"
            }`}
          >
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                step === "complete"
                  ? "border-primary bg-primary text-white"
                  : "border-gray-600"
              }`}
            >
              3
            </div>
            <span className="font-medium">Complete</span>
          </div>
        </div>
      </div>

      {/* Account Selection */}
      {step !== "complete" && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Select Account</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedAccountId}
              onValueChange={setSelectedAccountId}
              disabled={step === "preview"}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select an account to import transactions into" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {account.name} (
                    {(account.balance / 100).toLocaleString("en-US", {
                      style: "currency",
                      currency: "USD",
                    })}
                    )
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {/* Step Content */}
      {step === "upload" && (
        <ImportUploader
          onParse={(parsedTransactions) => {
            if (!selectedAccountId) {
              toast.error("Please select an account first");
              return;
            }
            handleParse(parsedTransactions);
          }}
        />
      )}

      {step === "preview" && (
        <ImportPreview
          transactions={transactions}
          categories={categories}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
          onImport={handleImport}
          onCancel={handleCancel}
          loading={loading}
        />
      )}

      {step === "complete" && (
        <Card>
          <CardContent className="text-center py-12">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">
              Import Complete!
            </h2>
            <p className="text-gray-400 mb-6">
              Successfully imported {importedCount} transaction
              {importedCount !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" onClick={handleStartNew}>
                Import More
              </Button>
              <Button onClick={() => router.push("/transactions")}>
                View Transactions
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
