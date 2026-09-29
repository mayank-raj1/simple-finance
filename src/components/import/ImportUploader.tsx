"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import { parseCSV } from "@/lib/utils/csvParser";
import { ParsedTransaction } from "@/lib/types/import";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileText, Loader2, Sparkles, Download } from "lucide-react";
import { toast } from "sonner";
import { isDemoMode } from "@/lib/demo/config";
import { createDemoSampleCsvFile, downloadDemoSampleCsv } from "@/lib/demo/sampleCsv";

interface ImportUploaderProps {
  onParse: (transactions: ParsedTransaction[]) => void | Promise<void>;
  onEmptyParse?: (message: string) => void;
  onFileProcessingStart?: (fileName: string) => void;
  onFileParsed?: (fileName: string, transactionCount: number) => void;
  onFileProcessingError?: (message: string) => void;
  emptyParseMessage?: string | null;
  busy?: boolean;
}

export function ImportUploader({
  onParse,
  onEmptyParse,
  onFileProcessingStart,
  onFileParsed,
  onFileProcessingError,
  emptyParseMessage,
  busy = false,
}: ImportUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (busy) return;

    if (!file.name.endsWith(".csv") && !file.name.endsWith(".txt")) {
      toast.error("Invalid file type. Please upload a .csv or .txt file.");
      return;
    }

    onFileProcessingStart?.(file.name);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const transactions = parseCSV(text);

        if (transactions.length === 0) {
          const message = "No parseable transactions found in the uploaded file.";
          onEmptyParse?.(message);
          onFileProcessingError?.(message);
          toast.error("No valid transactions found in the file.");
          return;
        }

        setFileName(file.name);
        onEmptyParse?.("");
        onFileParsed?.(file.name, transactions.length);
        toast.success(`Parsed ${transactions.length} transactions. Starting AI scan...`);
        await onParse(transactions);
      } catch (error) {
        console.error("Error parsing CSV:", error);
        const message = "Failed to process file. Please verify the CSV format and try again.";
        onEmptyParse?.(message);
        onFileProcessingError?.(message);
        if (error instanceof Error && error.message) {
          toast.error(error.message);
        } else {
          toast.error("Failed to process file. Please check the format.");
        }
      }
    };

    reader.onerror = () => {
      onFileProcessingError?.("Failed to read file.");
      toast.error("Failed to read file.");
    };

    reader.readAsText(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (busy) return;
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleClick = () => {
    if (busy) return;
    fileInputRef.current?.click();
  };

  return (
    <Card>
      <CardContent>
        {isDemoMode && (
          <div
            data-tour="import-sample"
            className="mb-4 flex flex-col gap-3 rounded-lg border border-emerald-300/25 bg-emerald-300/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
              <div>
                <p className="text-sm font-medium text-emerald-50">Try it with a sample statement</p>
                <p className="mt-1 text-sm text-emerald-50/70">
                  14 recent card transactions with messy bank descriptions. Watch the AI clean them up.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => handleFile(createDemoSampleCsvFile())}
              >
                Use sample statement
              </Button>
              <Button size="sm" variant="outline" onClick={downloadDemoSampleCsv}>
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </div>
          </div>
        )}
        <div
          onClick={handleClick}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={`
            border-2 border-dashed rounded-lg p-8 text-center
            transition-colors duration-200
            ${busy
              ? "cursor-not-allowed opacity-80 border-secondary bg-surface-inset"
              : "cursor-pointer"
            }
            ${
              busy
                ? "border-secondary bg-surface-inset"
                : isDragging
                  ? "border-primary bg-primary/5"
                  : "border-secondary hover:border-primary hover:bg-container-hover"
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleFileInput}
            disabled={busy}
            className="hidden"
          />

          <div className="flex flex-col items-center gap-4">
            {fileName ? (
              <>
                <FileText className="h-12 w-12 text-primary" />
                <div>
                  <p className="font-medium text-primary">
                    {fileName}
                  </p>
                  <p className="text-sm text-secondary mt-1">
                    Click to upload a different file
                  </p>
                </div>
              </>
            ) : (
              <>
                <Upload className="h-12 w-12 text-slate-400" />
                <div>
                  <p className="font-medium text-primary">
                    Drop your CSV file here, or click to browse
                  </p>
                  <p className="text-sm text-secondary mt-1">
                    Supports standard comma CSV and tab-separated bank exports
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {busy && (
          <div className="mt-4 rounded-lg border border-primary/30 bg-primary/10 p-4">
            <div className="flex items-start gap-3">
              <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-primary" />
              <div>
                <p className="text-sm font-medium text-primary">Current file is processing</p>
                <p className="mt-1 text-sm text-secondary">
                  Upload is locked until preparation finishes. Detailed progress is shown below.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 p-4 bg-surface-inset rounded-lg">
          <h4 className="text-sm font-medium text-primary mb-2">
            Expected Format:
          </h4>
          <code className="text-xs text-secondary font-mono">
            Date,Description,Debit,Credit,Card
            <br />
            2025-12-19,&quot;TIM HORTONS #1866, ON&quot;,9.47,,4505****4452
          </code>
        </div>

        {emptyParseMessage && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm font-medium text-amber-300">No transactions to review</p>
            <p className="mt-1 text-sm text-amber-200/90">{emptyParseMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
