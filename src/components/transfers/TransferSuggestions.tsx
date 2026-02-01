"use client";

import { TransferPair } from "@/lib/types/transfer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";

interface TransferSuggestionsProps {
  suggestions: TransferPair[];
  onLink: (transaction1Id: string, transaction2Id: string) => Promise<void>;
  onDismiss: (pairId: string) => void;
  accountsMap: Map<string, string>; // accountId -> accountName
}

export function TransferSuggestions({
  suggestions,
  onLink,
  onDismiss,
  accountsMap,
}: TransferSuggestionsProps) {
  const [processingPairs, setProcessingPairs] = useState<Set<string>>(new Set());

  if (suggestions.length === 0) {
    return null;
  }

  const handleLink = async (pair: TransferPair) => {
    setProcessingPairs((prev) => new Set(prev).add(pair.id));
    try {
      await onLink(pair.transaction1Id, pair.transaction2Id);
    } finally {
      setProcessingPairs((prev) => {
        const next = new Set(prev);
        next.delete(pair.id);
        return next;
      });
    }
  };

  const handleDismiss = (pairId: string) => {
    onDismiss(pairId);
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 0.9) return "High confidence";
    if (confidence >= 0.8) return "Good match";
    return "Possible match";
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return "text-green-600";
    if (confidence >= 0.8) return "text-blue-600";
    return "text-yellow-600";
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-5 w-5 text-blue-600" />
          <div>
            <CardTitle>Potential Transfers</CardTitle>
            <CardDescription>
              We found {suggestions.length} possible transfer{suggestions.length !== 1 ? "s" : ""} between accounts
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {suggestions.map((pair) => {
          const isProcessing = processingPairs.has(pair.id);
          const fromAccount = accountsMap.get(pair.fromAccountId) || "Unknown Account";
          const toAccount = accountsMap.get(pair.toAccountId) || "Unknown Account";

          return (
            <div
              key={pair.id}
              className="flex items-start gap-4 p-4 border rounded-lg bg-muted/30"
            >
              {/* Transfer Icon */}
              <div className="h-10 w-10 rounded-full bg-blue-900/50 flex items-center justify-center flex-shrink-0">
                <ArrowLeftRight className="h-5 w-5 text-blue-400" />
              </div>

              {/* Transfer Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium">Transfer</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full bg-muted ${getConfidenceColor(
                      pair.confidence
                    )}`}
                  >
                    {getConfidenceLabel(pair.confidence)}
                  </span>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <div className="flex items-center gap-2">
                    <span>From:</span>
                    <span className="font-medium text-foreground">{fromAccount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>To:</span>
                    <span className="font-medium text-foreground">{toAccount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>Date:</span>
                    <span>{format(pair.date, "MMM d, yyyy")}</span>
                  </div>
                </div>
              </div>

              {/* Amount */}
              <div className="text-right flex-shrink-0">
                <MoneyDisplay
                  amount={pair.amount}
                  className="font-semibold text-lg"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-2 flex-shrink-0">
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => handleLink(pair)}
                  disabled={isProcessing}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Check className="h-4 w-4 mr-1" />
                  Link
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDismiss(pair.id)}
                  disabled={isProcessing}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
