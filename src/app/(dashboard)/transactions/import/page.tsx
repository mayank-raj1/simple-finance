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
import {
  ImportPreparationProgress,
  ImportPreparationStage,
  ImportPreparationStageKey,
} from "@/components/import/ImportPreparationProgress";
import { ImportSourceSelector } from "@/components/import/ImportSourceSelector";
import { createBulkTransactions } from "@/lib/services/transactionService";
import {
  applyImportSourceLearning,
  touchImportSourceLastUsed,
} from "@/lib/services/importSourceService";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import {
  applyManualImportTransactionUpdate,
  applyMerchantCleanupResults,
  applyMerchantOverrideToMatchingTransactions,
  applyRuleOverrides,
  collectManualMappingOverrides,
} from "@/lib/utils/importTransparency";

type Step = "source" | "upload" | "preview" | "complete";

function createPreparationStages(): ImportPreparationStage[] {
  return [
    {
      key: "parsing",
      label: "Parse File",
      description: "Read the uploaded file and extract transaction rows.",
      status: "pending",
    },
    {
      key: "merchantCleanup",
      label: "Normalize Merchants",
      description: "Match known merchants and clean raw bank descriptions.",
      status: "pending",
    },
    {
      key: "categorySuggestion",
      label: "Suggest Categories",
      description: "Fill missing categories using memory, source defaults, and AI.",
      status: "pending",
    },
    {
      key: "reviewPreparation",
      label: "Prepare Review",
      description: "Apply rules and sort the rows for review.",
      status: "pending",
    },
  ];
}

function updatePreparationStage(
  stages: ImportPreparationStage[],
  key: ImportPreparationStageKey,
  updates: Partial<ImportPreparationStage>
): ImportPreparationStage[] {
  return stages.map((stage) => (stage.key === key ? { ...stage, ...updates } : stage));
}

function formatCount(label: string, value: number): string {
  return `${value} ${label}`;
}

const IMPORT_OVERRIDE_SYNC_BATCH_SIZE = 50;

function getPreparationStageLabel(stage: ImportPreparationStageKey): string {
  switch (stage) {
    case "parsing":
      return "Parse File";
    case "merchantCleanup":
      return "Normalize Merchants";
    case "categorySuggestion":
      return "Suggest Categories";
    case "reviewPreparation":
      return "Prepare Review";
    default: {
      const exhaustive: never = stage;
      return exhaustive;
    }
  }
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
  const [parsedTransactions, setParsedTransactions] = useState<ParsedTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [emptyParseMessage, setEmptyParseMessage] = useState<string | null>(null);
  const [preparationStages, setPreparationStages] = useState<ImportPreparationStage[]>(
    createPreparationStages()
  );
  const [preparationError, setPreparationError] = useState<string | null>(null);

  const combinedLoading = loading || cleanupLoading || preparing;
  const showPreparationProgress =
    parsedTransactions.length > 0 ||
    preparationError !== null ||
    preparationStages.some((stage) => stage.status !== "pending");

  const handleSourceSelect = (sourceId: string | null, sourceName?: string) => {
    setSelectedSourceId(sourceId);
    setSelectedSourceName(sourceName || null);
    setEmptyParseMessage(null);
    setPreparationStages(createPreparationStages());
    setPreparationError(null);
    setParsedTransactions([]);
    setStep("upload");
  };

  const handleParse = async (parsedTransactions: ParsedTransaction[]) => {
    if (!user) {
      toast.error("Not authenticated");
      return;
    }

    let activeStage: ImportPreparationStageKey = "merchantCleanup";

    try {
      setPreparing(true);
      setEmptyParseMessage(null);
      setPreparationError(null);
      setParsedTransactions(parsedTransactions);
      setPreparationStages(() =>
        updatePreparationStage(
          updatePreparationStage(createPreparationStages(), "parsing", {
            status: "complete",
            summary: `Parsed ${parsedTransactions.length} transaction${
              parsedTransactions.length !== 1 ? "s" : ""
            } from the uploaded file.`,
          }),
          "merchantCleanup",
          {
            status: "active",
            summary: `Preparing merchants and category suggestions for ${parsedTransactions.length} transaction${
              parsedTransactions.length !== 1 ? "s" : ""
            } on the server.`,
          }
        )
      );

      activeStage = "merchantCleanup";
      const cleanupResults = await cleanupBatch(
        user.uid,
        parsedTransactions.map((transaction) => ({
          id: transaction.id,
          rawDescription: transaction.rawDescription || transaction.name,
          type: transaction.type,
        })),
        {
          includeCategorization: true,
          importSourceId: selectedSourceId,
        }
      );

      const withPrepared = applyMerchantCleanupResults(parsedTransactions, cleanupResults);
      const cleanupSummary = withPrepared.reduce(
        (acc, transaction) => {
          const source = transaction.merchantDecision?.suggestedSource || "fallback";
          acc[source] = (acc[source] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );
      const categorySummary = withPrepared.reduce(
        (acc, transaction) => {
          const source = transaction.categoryDecision?.finalSource || "none";
          acc[source] = (acc[source] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );
      setPreparationStages((prev) =>
        updatePreparationStage(
          updatePreparationStage(prev, "merchantCleanup", {
            status: "complete",
            summary: [
              formatCount("from memory", cleanupSummary.memory || 0),
              formatCount("AI-normalized", cleanupSummary.ai || 0),
              formatCount("fallback cleanup", cleanupSummary.fallback || 0),
            ].join(" . "),
          }),
          "categorySuggestion",
          {
            status: "complete",
            summary: [
              formatCount("memory matches", categorySummary.memory || 0),
              formatCount("AI suggestions", categorySummary.ai || 0),
              formatCount("source defaults", categorySummary.default || 0),
              formatCount("still uncategorized", categorySummary.none || 0),
            ].join(" . "),
          }
        )
      );

      setPreparationStages((prev) =>
        updatePreparationStage(prev, "reviewPreparation", {
          status: "active",
          summary: "Applying import rules and sorting rows by attention needed.",
        })
      );

      activeStage = "reviewPreparation";
      const withRules = applyRuleOverrides(withPrepared, rules, {
        importSourceId: selectedSourceId,
        importSourceName: selectedSourceName,
      });

      setTransactions(withRules);
      setStep("preview");
      const greenCount = withRules.filter(
        (transaction) => transaction.categoryDecision?.finalTier === "green"
      ).length;
      const yellowCount = withRules.filter(
        (transaction) => transaction.categoryDecision?.finalTier === "yellow"
      ).length;
      const redCount = withRules.filter(
        (transaction) => transaction.categoryDecision?.finalTier === "red"
      ).length;
      const ruleCount = withRules.filter((transaction) => transaction.ruleApplied).length;
      setPreparationStages((prev) =>
        updatePreparationStage(prev, "reviewPreparation", {
          status: "complete",
          summary: [
            formatCount("rule overrides", ruleCount),
            formatCount("green", greenCount),
            formatCount("yellow", yellowCount),
            formatCount("red", redCount),
          ].join(" . "),
        })
      );
      toast.success(
        `Import review is ready for ${withRules.length} transaction${
          withRules.length !== 1 ? "s" : ""
        } (${greenCount} green / ${yellowCount} yellow / ${redCount} red)`
      );
    } catch (error) {
      console.error("Error preparing import:", error);
      const details =
        error instanceof Error
          ? error.message
          : "Failed to run AI cleanup and categorization.";
      setPreparationError(details);
      setPreparationStages((prev) =>
        updatePreparationStage(prev, activeStage, {
          status: "error",
          summary: details,
        })
      );
      toast.error(
        `Import preparation failed during ${getPreparationStageLabel(activeStage)}. ${details}`
      );
    } finally {
      setPreparing(false);
    }
  };

  const handleUpdate = (id: string, updates: Partial<ParsedTransaction>) => {
    setTransactions((prev) =>
      prev.map((transaction) =>
        transaction.id === id
          ? applyManualImportTransactionUpdate(transaction, updates)
          : transaction
      )
    );
  };

  const handleApplyMerchantToAll = (transactionId: string) => {
    const current = transactions.find((transaction) => transaction.id === transactionId);
    if (!current) return;

    const cleanedMerchant = (current.cleanedMerchant || current.name || "").trim();
    if (!cleanedMerchant) {
      toast.error("Merchant name cannot be empty.");
      return;
    }

    setTransactions((prev) => applyMerchantOverrideToMatchingTransactions(prev, transactionId));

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

      const manualOverrides = collectManualMappingOverrides(selectedTransactions);

      if (manualOverrides.length > 0) {
        try {
          for (let i = 0; i < manualOverrides.length; i += IMPORT_OVERRIDE_SYNC_BATCH_SIZE) {
            const chunk = manualOverrides.slice(i, i + IMPORT_OVERRIDE_SYNC_BATCH_SIZE);
            await cleanupBatch(
              user.uid,
              chunk.map((update, index) => ({
                id: `${i + index}`,
                rawDescription: update.rawDescription,
                overrideCleanedName: update.cleanedMerchant,
                categoryId: update.categoryId,
              }))
            );
          }
        } catch (error) {
          console.warn("Import override sync failed; continuing with transaction import", error);
          toast.warning(
            "Imported transactions will continue, but some manual import overrides could not be saved for future suggestions."
          );
        }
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
    setParsedTransactions([]);
    setPreparationStages(createPreparationStages());
    setPreparationError(null);
    setStep("upload");
  };

  const handleStartNew = () => {
    setTransactions([]);
    setSelectedSourceId(null);
    setSelectedSourceName(null);
    setImportedCount(0);
    setEmptyParseMessage(null);
    setParsedTransactions([]);
    setPreparationStages(createPreparationStages());
    setPreparationError(null);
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
        <div className="space-y-4">
          <ImportUploader
            onParse={handleParse}
            onEmptyParse={(message) => setEmptyParseMessage(message || null)}
            onFileProcessingStart={() => {
              setTransactions([]);
              setParsedTransactions([]);
              setPreparationError(null);
              setPreparationStages(
                updatePreparationStage(createPreparationStages(), "parsing", {
                  status: "active",
                  summary: "Reading the file and extracting raw transaction rows.",
                })
              );
            }}
            onFileParsed={(_, transactionCount) => {
              setPreparationStages((prev) =>
                updatePreparationStage(prev, "parsing", {
                  status: "complete",
                  summary: `Parsed ${transactionCount} transaction${
                    transactionCount !== 1 ? "s" : ""
                  } from the uploaded file.`,
                })
              );
            }}
            onFileProcessingError={(message) => {
              setPreparationError(message);
              setPreparationStages((prev) =>
                updatePreparationStage(prev, "parsing", {
                  status: "error",
                  summary: message,
                })
              );
            }}
            emptyParseMessage={emptyParseMessage}
            busy={preparing || cleanupLoading}
          />
          {showPreparationProgress && (
            <ImportPreparationProgress
              stages={preparationStages}
              errorMessage={preparationError}
              canRetry={!combinedLoading && parsedTransactions.length > 0}
              onRetry={() => {
                void handleParse(parsedTransactions);
              }}
            />
          )}
        </div>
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
