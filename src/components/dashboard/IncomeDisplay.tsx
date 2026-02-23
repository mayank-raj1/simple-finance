"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncome } from "@/lib/hooks/useIncome";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import { Pencil, Check, X, DollarSign } from "lucide-react";
import { toast } from "sonner";

export function IncomeDisplay() {
  const { income, loading, saveIncome, yearMonth } = useIncome();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");

  const handleEdit = () => {
    setAmount(income ? (income.amount / 100).toFixed(2) : "");
    setEditing(true);
  };

  const handleSave = async () => {
    const value = parseFloat(amount);
    if (isNaN(value) || value < 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    try {
      await saveIncome({ amount: value });
      setEditing(false);
      toast.success("Monthly income saved");
    } catch {
      toast.error("Failed to save income");
    }
  };

  const handleCancel = () => {
    setEditing(false);
  };

  if (loading) {
    return (
      <Card className="bg-container shadow-border-xs">
        <CardContent className="p-6">
          <div className="animate-pulse h-12 bg-gray-800 rounded" />
        </CardContent>
      </Card>
    );
  }

  const monthLabel = new Date(yearMonth + "-01").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <Card className="bg-container shadow-border-xs">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-900/50">
              <DollarSign className="h-5 w-5 text-green-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Monthly Income</p>
              <p className="text-xs text-gray-500">{monthLabel}</p>
            </div>
          </div>

          {editing ? (
            <div className="flex items-center gap-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className="pl-7 w-36"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSave();
                    if (e.key === "Escape") handleCancel();
                  }}
                  autoFocus
                />
              </div>
              <Button size="icon" variant="ghost" onClick={handleSave}>
                <Check className="h-4 w-4 text-green-400" />
              </Button>
              <Button size="icon" variant="ghost" onClick={handleCancel}>
                <X className="h-4 w-4 text-gray-400" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {income ? (
                <MoneyDisplay
                  amount={income.amount}
                  className="text-2xl font-bold text-green-500"
                />
              ) : (
                <span className="text-xl text-gray-500">Not set</span>
              )}
              <Button size="icon" variant="ghost" onClick={handleEdit}>
                <Pencil className="h-4 w-4 text-gray-400" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
