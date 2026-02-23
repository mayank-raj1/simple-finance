"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import { parseCSV } from "@/lib/utils/csvParser";
import { ParsedTransaction } from "@/lib/types/import";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileText } from "lucide-react";
import { toast } from "sonner";

interface ImportUploaderProps {
  onParse: (transactions: ParsedTransaction[]) => void | Promise<void>;
  onEmptyParse?: (message: string) => void;
  emptyParseMessage?: string | null;
}

export function ImportUploader({
  onParse,
  onEmptyParse,
  emptyParseMessage,
}: ImportUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!file.name.endsWith(".csv") && !file.name.endsWith(".txt")) {
      toast.error("Invalid file type. Please upload a .csv or .txt file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const transactions = parseCSV(text);

        if (transactions.length === 0) {
          onEmptyParse?.("No parseable transactions found in the uploaded file.");
          toast.error("No valid transactions found in the file.");
          return;
        }

        setFileName(file.name);
        onEmptyParse?.("");
        onParse(transactions);
        toast.success(`Parsed ${transactions.length} transactions`);
      } catch (error) {
        console.error("Error parsing CSV:", error);
        onEmptyParse?.("Failed to parse file. Please verify the CSV format and try again.");
        toast.error("Failed to parse file. Please check the format.");
      }
    };

    reader.onerror = () => {
      toast.error("Failed to read file.");
    };

    reader.readAsText(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Card>
      <CardContent>
        <div
          onClick={handleClick}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={`
            border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
            transition-colors duration-200
            ${isDragging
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
                    Supports .csv and .txt files with tab-separated values
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 p-4 bg-surface-inset rounded-lg">
          <h4 className="text-sm font-medium text-primary mb-2">
            Expected Format:
          </h4>
          <code className="text-xs text-secondary font-mono">
            Date&nbsp;&nbsp;&nbsp;&nbsp;Description&nbsp;&nbsp;&nbsp;&nbsp;Debit&nbsp;&nbsp;&nbsp;&nbsp;Credit&nbsp;&nbsp;&nbsp;&nbsp;Card
            <br />
            2025-12-19&nbsp;&nbsp;TIM HORTONS&nbsp;&nbsp;9.47&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;4505****4452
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
