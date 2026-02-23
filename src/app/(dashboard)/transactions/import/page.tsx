"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useImportSources } from "@/lib/hooks/useImportSources";
import { useCategories } from "@/lib/hooks/useCategories";
import { useRules } from "@/lib/hooks/useRules";
import { ParsedTransaction } from "@/lib/types/import";
import { ImportUploader } from "@/components/import/ImportUploader";
import { ImportPreview } from "@/components/import/ImportPreview";
import { ImportSourceSelector } from "@/components/import/ImportSourceSelector";
import { createBulkTransactions } from "@/lib/services/transactionService";
import { touchImportSourceLastUsed } from "@/lib/services/importSourceService";
import { applyRules } from "@/lib/utils/ruleEngine";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";

type Step = "source" | "upload" | "preview" | "complete";

export default function ImportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { sources } = useImportSources();
  const { categories } = useCategories();
  const { rules } = useRules();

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

  const handleParse = (parsedTransactions: ParsedTransaction[]) => {
    const transactionsWithRules = parsedTransactions.map((transaction) => {
      const ruleResults = applyRules(
        {
          name: transaction.name,
          amount: Math.abs(transaction.amount),
          accountId: selectedSourceId || "",
        },
        rules
      );

      const hadCategory = !!transaction.categoryId;
      const newCategoryId = ruleResults.categoryId || transaction.categoryId;

      return {
        ...transaction,
        categoryId: newCategoryId,
        ruleApplied: !hadCategory && !!ruleResults.categoryId,
      };
    });

    setTransactions(transactionsWithRules);
    setStep("preview");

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
        await touchImportSourceLastUsed(user.uid, selectedSourceId).catch(() => {});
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
          Upload a CSV file to import transactions
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-8">
        <div className="flex items-center gap-4">
          {[
            { key: "source", label: "Source", num: 1 },
            { key: "upload", label: "Upload", num: 2 },
            { key: "preview", label: "Preview", num: 3 },
            { key: "complete", label: "Complete", num: 4 },
          ].map((s) => (
            <div key={s.key} className="flex items-center gap-2 flex-1 last:flex-none">
              <div
                className={`flex items-center gap-2 ${
                  step === s.key ? "text-primary" : "text-gray-600"
                }`}
              >
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                    step === s.key
                      ? "border-primary bg-primary text-white"
                      : "border-gray-600"
                  }`}
                >
                  {s.num}
                </div>
                <span className="font-medium hidden sm:inline">{s.label}</span>
              </div>
              {s.key !== "complete" && <div className="flex-1 h-px bg-gray-600" />}
            </div>
          ))}
        </div>
      </div>

      {/* Import Source info */}
      {step !== "complete" && step !== "source" && selectedSourceName && (
        <div className="mb-4 text-sm text-gray-400">
          Importing to: <span className="text-white font-medium">{selectedSourceName}</span>
        </div>
      )}

      {/* Step Content */}
      {step === "source" && (
        <ImportSourceSelector onSelect={handleSourceSelect} />
      )}

      {step === "upload" && (
        <ImportUploader
          onParse={handleParse}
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
