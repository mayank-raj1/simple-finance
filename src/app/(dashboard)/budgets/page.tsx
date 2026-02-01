"use client";

import { useState, useEffect } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { BudgetCard } from "@/components/budgets/BudgetCard";
import { BudgetForm } from "@/components/budgets/BudgetForm";
import { useBudgets } from "@/lib/hooks/useBudgets";
import { BudgetWithActuals } from "@/lib/types/budget";
import { Plus, PiggyBank } from "lucide-react";
import { toast } from "sonner";

export default function BudgetsPage() {
  const currentYear = new Date().getFullYear();
  const { budgets, currentBudget, loading, addBudget, fetchBudgetWithActuals } = useBudgets(
    currentYear
  );
  const [showForm, setShowForm] = useState(false);
  const [budgetsWithActuals, setBudgetsWithActuals] = useState<BudgetWithActuals[]>(
    []
  );
  const [loadingActuals, setLoadingActuals] = useState(false);

  // Fetch actuals for all budgets
  useEffect(() => {
    async function fetchActuals() {
      if (budgets.length === 0) return;

      setLoadingActuals(true);
      try {
        const budgetsWithActualsData = await Promise.all(
          budgets.map(async (budget) => {
            const withActuals = await fetchBudgetWithActuals(
              budget.year,
              budget.month
            );
            return withActuals || budget;
          })
        );
        setBudgetsWithActuals(budgetsWithActualsData as BudgetWithActuals[]);
      } catch (error) {
        console.error("Failed to fetch budget actuals:", error);
      } finally {
        setLoadingActuals(false);
      }
    }

    fetchActuals();
  }, [budgets, fetchBudgetWithActuals]);

  const handleCreateBudget = async (data: any) => {
    try {
      await addBudget(data);
      toast.success("Budget created successfully");
    } catch (error: any) {
      toast.error(error.message || "Failed to create budget");
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Budgets" description="Plan and track your monthly budgets" />
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading budgets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        description="Plan and track your monthly budgets"
        actions={
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            Create Budget
          </Button>
        }
      />

      {/* Current Month Budget */}
      {currentBudget && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Current Month</h2>
          <BudgetCard budget={currentBudget} />
        </div>
      )}

      {/* All Budgets */}
      {budgetsWithActuals.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">
            {currentYear} Budgets
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {loadingActuals
              ? budgets.map((budget) => (
                  <div
                    key={budget.id}
                    className="h-64 rounded-lg border bg-card animate-pulse"
                  />
                ))
              : budgetsWithActuals.map((budget) => (
                  <BudgetCard key={budget.id} budget={budget} />
                ))}
          </div>
        </div>
      ) : (
        !currentBudget && (
          <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-lg">
            <PiggyBank className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No budgets yet</h3>
            <p className="text-muted-foreground mb-4 text-center max-w-md">
              Create your first budget to start tracking your income and expenses
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" />
              Create Budget
            </Button>
          </div>
        )
      )}

      <BudgetForm
        open={showForm}
        onOpenChange={setShowForm}
        onSubmit={handleCreateBudget}
      />
    </div>
  );
}
