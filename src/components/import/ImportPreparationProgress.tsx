"use client";

import { CheckCircle2, CircleDot, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";

export type ImportPreparationStageKey =
  | "parsing"
  | "merchantCleanup"
  | "categorySuggestion"
  | "reviewPreparation";

export interface ImportPreparationStage {
  key: ImportPreparationStageKey;
  label: string;
  description: string;
  status: "pending" | "active" | "complete" | "error";
  summary?: string;
}

interface ImportPreparationProgressProps {
  stages: ImportPreparationStage[];
  errorMessage?: string | null;
  canRetry?: boolean;
  onRetry?: () => void;
}

export function ImportPreparationProgress({
  stages,
  errorMessage,
  canRetry = false,
  onRetry,
}: ImportPreparationProgressProps) {
  const completedCount = stages.filter((stage) => stage.status === "complete").length;
  const activeCount = stages.some((stage) => stage.status === "active") ? 0.5 : 0;
  const progress = (completedCount + activeCount) / Math.max(stages.length, 1);

  return (
    <Card className="border-primary/20 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.16),transparent_45%),linear-gradient(180deg,rgba(15,23,42,0.96),rgba(15,23,42,0.88))]">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base text-white">Import Preparation</CardTitle>
            <p className="mt-1 text-sm text-slate-300">
              We parse the file, clean merchant names, suggest categories, then prepare the review
              table. Nothing is imported until you confirm on Review.
            </p>
          </div>
          {canRetry && onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={progress * 100} />

        <div className="grid gap-3 md:grid-cols-2">
          {stages.map((stage) => (
            <div
              key={stage.key}
              className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {stage.status === "complete" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  )}
                  {stage.status === "active" && (
                    <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
                  )}
                  {stage.status === "error" && (
                    <TriangleAlert className="h-4 w-4 text-amber-300" />
                  )}
                  {stage.status === "pending" && (
                    <CircleDot className="h-4 w-4 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-white">{stage.label}</p>
                    <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                      {stage.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">{stage.description}</p>
                  {stage.summary && (
                    <p className="mt-2 text-xs text-slate-400">{stage.summary}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p className="font-medium">Preparation stopped</p>
            <p className="mt-1">{errorMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
