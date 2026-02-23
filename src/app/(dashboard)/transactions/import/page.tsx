"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/lib/hooks/useCategories";
import { useRules } from "@/lib/hooks/useRules";
import { useMerchantCleanup } from "@/lib/hooks/useMerchantCleanup";
import { ParsedTransaction } from "@/lib/types/import";
import { ImportUploader } from "@/components/import/ImportUploader";
import { ImportPreview } from "@/components/import/ImportPreview";
import { ImportSourceSelector } from "@/components/import/ImportSourceSelector";
import { createBulkTransactions } from "@/lib/services/transactionService";
import {
  applyImportSourceLearning,
  touchImportSourceLastUsed,
} from "@/lib/services/importSourceService";
import { categorizeMerchantBatchRequest } from "@/lib/services/aiImportClientService";
import { applyRules } from "@/lib/utils/ruleEngine";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";

type Step = "source" | "upload" | "preview" | "complete";

export default function ImportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { categories } = useCategories();
  const { rules } = useRules();
  const { cleanupBatch } = useMerchantCleanup();

  const [step, setStep] = useState<Step>("source");
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [selectedSourceName, setSelectedSourceName] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  const handleSourceSelect = (sourceId: string | null, sourceName?: string) => {
    setSelectedSourceId(sourceId);
    setSelectedSourceName(sourceName || null);
    setStep("upload");
  };

  const handleParse = async (parsedTransactions: ParsedTransaction[]) => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    try {
      setLoading(true);

      const cleanupResults = await cleanupBatch(
        user.uid,
        parsedTransactions.map((transaction) => ({
          id: transaction.id,
          rawDescription: transaction.rawDescription || transaction.name,
        }))
      );

      const withCleanup: ParsedTransaction[] = parsedTransactions.map((transaction) => {
        const cleanup = cleanupResults[transaction.id];
        const cleanedMerchant = cleanup?.cleanedName || transaction.cleanedMerchant || transaction.name;
        return {
          ...transaction,
          rawDescription: transaction.rawDescription || transaction.name,
          cleanedMerchant,
          name: cleanedMerchant,
        };
      });

      const categorizationResults = await categorizeMerchantBatchRequest(
        user.uid,
        withCleanup.map((transaction) => ({
          id: transaction.id,
          rawDescription: transaction.rawDescription || transaction.name,
          cleanedMerchant: transaction.cleanedMerchant || transaction.name,
          type: transaction.type,
        })),
        selectedSourceId
      );

      const withRules: ParsedTransaction[] = withCleanup.map((transaction) => {
        const categorization = categorizationResults[transaction.id];
        const aiCategoryId = categorization?.categoryId || transaction.categoryId;

        const ruleResults = applyRules(
          {
            name: transaction.cleanedMerchant || transaction.name,
            amount: Math.abs(transaction.amount),
            accountId: selectedSourceId || "",
          },
          rules
        );

        const finalCategoryId = ruleResults.categoryId || aiCategoryId;
        const ruleApplied = !!ruleResults.categoryId && ruleResults.categoryId !== aiCategoryId;

        return {
          ...transaction,
          aiSuggestedCategoryId: aiCategoryId,
          categoryId: finalCategoryId,
          categorizationConfidence:
            categorization?.confidence ?? transaction.categorizationConfidence ?? 0,
          categorizationTier:
            categorization?.tier || transaction.categorizationTier || "red",
          categorizationSource: ruleApplied
            ? "rule"
            : categorization?.source || transaction.categorizationSource || "default",
          ruleApplied,
        };
      });

      setTransactions(withRules);
      setStep("preview");

      const appliedRulesCount = withRules.filter((transaction) => transaction.ruleApplied).length;
      if (appliedRulesCount > 0) {
        toast.success(
          `Applied rules to ${appliedRulesCount} transaction${appliedRulesCount !== 1 ? "s" : ""}`
        );
      }
    } catch (error) {
      console.error("Error preparing import:", error);
      toast.error("Failed to run AI categorization pipeline");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = (id: string, updates: Partial<ParsedTransaction>) => {
    setTransactions((prev) => prev.map((transaction) => (transaction.id === id ? { ...transaction, ...updates } : transaction)));
  };

  const handleRemove = (id: string) => {
    setTransactions((prev) => prev.filter((transaction) => transaction.id !== id));
  };

  const handleImport = async () => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    try {
      setLoading(true);
      const result = await createBulkTransactions(
        user.uid,
        selectedSourceId,
        transactions,
        selectedSourceName || undefined
      );

      if (selectedSourceId) {
        const selectedTransactions = transactions.filter((transaction) => transaction.selected);
        await Promise.all([
          touchImportSourceLastUsed(user.uid, selectedSourceId).catch(() => {}),
          applyImportSourceLearning(user.uid, selectedSourceId, selectedTransactions).catch(
            () => {}
          ),
        ]);
      }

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
    setSelectedSourceId(null);
    setSelectedSourceName(null);
    setImportedCount(0);
    setStep("source");
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="mb-6">
        <Link
          href="/transactions"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Transactions
        </Link>
        <h1 className="text-3xl font-bold text-white">Import Transactions</h1>
        <p className="text-gray-400 mt-2">Upload a CSV file to import transactions</p>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-4">
          {[
            { key: "source", label: "Source", num: 1 },
            { key: "upload", label: "Upload", num: 2 },
            { key: "preview", label: "Preview", num: 3 },
            { key: "complete", label: "Complete", num: 4 },
          ].map((stepItem) => (
            <div key={stepItem.key} className="flex items-center gap-2 flex-1 last:flex-none">
              <div
                className={`flex items-center gap-2 ${
                  step === stepItem.key ? "text-primary" : "text-gray-600"
                }`}
              >
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                    step === stepItem.key
                      ? "border-primary bg-primary text-white"
                      : "border-gray-600"
                  }`}
                >
                  {stepItem.num}
                </div>
                <span className="font-medium hidden sm:inline">{stepItem.label}</span>
              </div>
              {stepItem.key !== "complete" && <div className="flex-1 h-px bg-gray-600" />}
            </div>
          ))}
        </div>
      </div>

      {step !== "complete" && step !== "source" && selectedSourceName && (
        <div className="mb-4 text-sm text-gray-400">
          Importing to: <span className="text-white font-medium">{selectedSourceName}</span>
        </div>
      )}

      {step === "source" && <ImportSourceSelector onSelect={handleSourceSelect} />}

      {step === "upload" && <ImportUploader onParse={handleParse} />}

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
            <h2 className="text-2xl font-bold text-white mb-2">Import Complete!</h2>
            <p className="text-gray-400 mb-6">
              Successfully imported {importedCount} transaction{importedCount !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" onClick={handleStartNew}>
                Import More
              </Button>
              <Button onClick={() => router.push("/transactions")}>View Transactions</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
