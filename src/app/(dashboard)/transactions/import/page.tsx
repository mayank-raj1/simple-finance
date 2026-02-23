"use client";

import { useMemo, useState } from "react";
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
import { applyRules } from "@/lib/utils/ruleEngine";
import { categorizeMerchantBatchRequest } from "@/lib/services/aiImportClientService";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";

type Step = "source" | "upload" | "preview" | "complete";

function normalizeRaw(value: string): string {
  return value.trim().toLowerCase();
}

export default function ImportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { categories } = useCategories();
  const { rules } = useRules();
  const { cleanupBatch, loading: cleanupLoading } = useMerchantCleanup();

  const [step, setStep] = useState<Step>("source");
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [selectedSourceName, setSelectedSourceName] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [emptyParseMessage, setEmptyParseMessage] = useState<string | null>(null);

  const combinedLoading = loading || cleanupLoading;

  const handleSourceSelect = (sourceId: string | null, sourceName?: string) => {
    setSelectedSourceId(sourceId);
    setSelectedSourceName(sourceName || null);
    setEmptyParseMessage(null);
    setStep("upload");
  };

  const handleParse = async (parsedTransactions: ParsedTransaction[]) => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    try {
      setLoading(true);
      setEmptyParseMessage(null);

      const cleanupResults = await cleanupBatch(
        user.uid,
        parsedTransactions.map((transaction) => ({
          id: transaction.id,
          rawDescription: transaction.rawDescription || transaction.name,
        }))
      );

      const merchantCleaned: ParsedTransaction[] = parsedTransactions.map((transaction) => {
        const cleanup = cleanupResults[transaction.id];
        const cleanedMerchant = cleanup?.cleanedName || transaction.name;
        return {
          ...transaction,
          rawDescription: transaction.rawDescription || transaction.name,
          cleanedMerchant,
          name: cleanedMerchant,
          categoryId: transaction.categoryId || cleanup?.categoryId || undefined,
          categorizationConfidence: cleanup?.confidence || 0.3,
          categorizationTier: cleanup?.tier || "red",
          categorizationSource: cleanup?.source || "fallback",
        };
      });

      const categorizationResults = await categorizeMerchantBatchRequest(
        user.uid,
        merchantCleaned.map((transaction) => ({
          id: transaction.id,
          rawDescription: transaction.rawDescription || transaction.name,
          cleanedMerchant: transaction.cleanedMerchant || transaction.name,
          type: transaction.type,
        })),
        selectedSourceId
      );

      const withAiCategories: ParsedTransaction[] = merchantCleaned.map((transaction) => {
        const categorization = categorizationResults[transaction.id];
        return {
          ...transaction,
          aiSuggestedCategoryId: categorization?.categoryId || transaction.categoryId,
          categoryId: categorization?.categoryId || transaction.categoryId,
          categorizationConfidence:
            categorization?.confidence ?? transaction.categorizationConfidence,
          categorizationTier: categorization?.tier || transaction.categorizationTier,
          categorizationSource: categorization?.source || transaction.categorizationSource,
        };
      });

      const withRules: ParsedTransaction[] = withAiCategories.map((transaction) => {
        const ruleResults = applyRules(
          {
            name: transaction.name,
            cleanedMerchant: transaction.cleanedMerchant,
            amount: Math.abs(transaction.amount),
            importSource: selectedSourceName || selectedSourceId || undefined,
            accountId: selectedSourceId || undefined,
          },
          rules
        );

        const ruleCategory = ruleResults.categoryId;
        const ruleApplied = Boolean(ruleCategory && ruleCategory !== transaction.categoryId);

        return {
          ...transaction,
          categoryId: ruleCategory || transaction.categoryId,
          ruleApplied,
          categorizationSource: ruleApplied
            ? "rule"
            : transaction.categorizationSource || "default",
        };
      });

      setTransactions(withRules);
      setStep("preview");

      const greenCount = withRules.filter((t) => t.categorizationTier === "green").length;
      const yellowCount = withRules.filter((t) => t.categorizationTier === "yellow").length;
      const redCount = withRules.filter((t) => t.categorizationTier === "red").length;
      toast.success(
        `Prepared ${withRules.length} transactions (${greenCount} green / ${yellowCount} yellow / ${redCount} red)`
      );
    } catch (error) {
      console.error("Error preparing import:", error);
      toast.error("Failed to run AI cleanup and categorization.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = (id: string, updates: Partial<ParsedTransaction>) => {
    setTransactions((prev) =>
      prev.map((transaction) => {
        if (transaction.id !== id) return transaction;

        const nextCleaned = updates.cleanedMerchant ?? updates.name ?? transaction.cleanedMerchant;
        const nextName = updates.name ?? (nextCleaned || transaction.name);

        return {
          ...transaction,
          ...updates,
          cleanedMerchant: nextCleaned,
          name: nextName,
          categorizationSource:
            updates.categoryId !== undefined || updates.cleanedMerchant !== undefined
              ? "manual"
              : transaction.categorizationSource,
          categorizationTier:
            updates.categoryId !== undefined || updates.cleanedMerchant !== undefined
              ? "green"
              : transaction.categorizationTier,
          categorizationConfidence:
            updates.categoryId !== undefined || updates.cleanedMerchant !== undefined
              ? 1
              : transaction.categorizationConfidence,
        };
      })
    );
  };

  const handleApplyMerchantToAll = async (transactionId: string) => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    const current = transactions.find((transaction) => transaction.id === transactionId);
    if (!current) return;

    const rawDescription = current.rawDescription || current.name;
    const cleanedMerchant = (current.cleanedMerchant || current.name || "").trim();
    if (!cleanedMerchant) {
      toast.error("Merchant name cannot be empty.");
      return;
    }

    const rawKey = normalizeRaw(rawDescription);
    setTransactions((prev) =>
      prev.map((transaction) => {
        const candidateRaw = transaction.rawDescription || transaction.name;
        if (normalizeRaw(candidateRaw) !== rawKey) {
          return transaction;
        }

        return {
          ...transaction,
          cleanedMerchant,
          name: cleanedMerchant,
          categoryId: current.categoryId,
          categorizationSource: "manual",
          categorizationTier: "green",
          categorizationConfidence: 1,
        };
      })
    );

    toast.success("Applied merchant override locally. It will be saved on import.");
  };

  const selectedTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.selected),
    [transactions]
  );

  const handleImport = async () => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    try {
      setLoading(true);

      const mappingUpdatesByRaw = new Map<
        string,
        { rawDescription: string; cleanedMerchant: string; categoryId?: string }
      >();

      for (const transaction of selectedTransactions) {
        const rawDescription = transaction.rawDescription || transaction.name;
        const cleanedMerchant = transaction.cleanedMerchant || transaction.name;

        if (!rawDescription || !cleanedMerchant) continue;

        mappingUpdatesByRaw.set(normalizeRaw(rawDescription), {
          rawDescription,
          cleanedMerchant,
          categoryId: transaction.categoryId,
        });
      }

      if (mappingUpdatesByRaw.size > 0) {
        await cleanupBatch(
          user.uid,
          Array.from(mappingUpdatesByRaw.values()).map((update, index) => ({
            id: `${index}`,
            rawDescription: update.rawDescription,
            overrideCleanedName: update.cleanedMerchant,
            categoryId: update.categoryId,
          }))
        );
      }

      const result = await createBulkTransactions(
        user.uid,
        selectedSourceId,
        transactions,
        selectedSourceName || undefined
      );

      if (selectedSourceId) {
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
    setEmptyParseMessage(null);
    setStep("upload");
  };

  const handleStartNew = () => {
    setTransactions([]);
    setSelectedSourceId(null);
    setSelectedSourceName(null);
    setImportedCount(0);
    setEmptyParseMessage(null);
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
            { key: "preview", label: "Review", num: 3 },
            { key: "complete", label: "Complete", num: 4 },
          ].map((item) => (
            <div key={item.key} className="flex items-center gap-2 flex-1 last:flex-none">
              <div
                className={`flex items-center gap-2 ${
                  step === item.key ? "text-primary" : "text-gray-600"
                }`}
              >
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                    step === item.key
                      ? "border-primary bg-primary text-white"
                      : "border-gray-600"
                  }`}
                >
                  {item.num}
                </div>
                <span className="font-medium hidden sm:inline">{item.label}</span>
              </div>
              {item.key !== "complete" && <div className="flex-1 h-px bg-gray-600" />}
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

      {step === "upload" && (
        <ImportUploader
          onParse={handleParse}
          onEmptyParse={(message) => setEmptyParseMessage(message || null)}
          emptyParseMessage={emptyParseMessage}
        />
      )}

      {step === "preview" && (
        <ImportPreview
          transactions={transactions}
          categories={categories}
          onUpdate={handleUpdate}
          onRemove={(id) =>
            setTransactions((prev) => prev.filter((transaction) => transaction.id !== id))
          }
          onApplyMerchantToAll={handleApplyMerchantToAll}
          onImport={handleImport}
          onCancel={handleCancel}
          loading={combinedLoading}
        />
      )}

      {step === "complete" && (
        <Card>
          <CardContent className="text-center py-12">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Import Complete!</h2>
            <p className="text-gray-400 mb-6">
              Successfully imported {importedCount} transaction
              {importedCount !== 1 ? "s" : ""}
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
