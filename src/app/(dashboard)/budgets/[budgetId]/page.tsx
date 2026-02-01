"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { BudgetSummary } from "@/components/budgets/BudgetSummary";
import { BudgetProgress } from "@/components/budgets/BudgetProgress";
import { BudgetForm } from "@/components/budgets/BudgetForm";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/lib/hooks/useCategories";
import { getBudget, getBudgetWithActuals, deleteBudget } from "@/lib/services/budgetService";
import { Budget, BudgetWithActuals } from "@/lib/types/budget";
import { ArrowLeft, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBudgets } from "@/lib/hooks/useBudgets";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function BudgetDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { categories } = useCategories();
  const { editBudget } = useBudgets();

  const budgetId = params.budgetId as string;

  const [budget, setBudget] = useState<Budget | null>(null);
  const [budgetWithActuals, setBudgetWithActuals] = useState<BudgetWithActuals | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function fetchBudgetData() {
      if (!user) return;

      try {
        setLoading(true);
        const budgetData = await getBudget(user.uid, budgetId);

        if (!budgetData) {
          toast.error("Budget not found");
          router.push("/budgets");
          return;
        }

        setBudget(budgetData);

        const withActuals = await getBudgetWithActuals(
          user.uid,
          budgetData.year,
          budgetData.month
        );

        setBudgetWithActuals(withActuals);
      } catch (error) {
        console.error("Failed to fetch budget:", error);
        toast.error("Failed to load budget");
      } finally {
        setLoading(false);
      }
    }

    fetchBudgetData();
  }, [user, budgetId, router]);

  const handleEdit = async (data: any) => {
    try {
      await editBudget(budgetId, data);
      toast.success("Budget updated successfully");

      // Refresh budget data
      if (user && budget) {
        const updatedBudget = await getBudget(user.uid, budgetId);
        if (updatedBudget) {
          setBudget(updatedBudget);
          const withActuals = await getBudgetWithActuals(
            user.uid,
            updatedBudget.year,
            updatedBudget.month
          );
          setBudgetWithActuals(withActuals);
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update budget");
      throw error;
    }
  };

  const handleDelete = async () => {
    if (!user) return;

    try {
      setDeleting(true);
      await deleteBudget(user.uid, budgetId);
      toast.success("Budget deleted successfully");
      router.push("/budgets");
    } catch (error) {
      console.error("Failed to delete budget:", error);
      toast.error("Failed to delete budget");
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Loading..." />
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading budget details...</p>
        </div>
      </div>
    );
  }

  if (!budget || !budgetWithActuals) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${MONTH_NAMES[budget.month - 1]} ${budget.year}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/budgets">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowEditForm(true)}>
              <Edit className="h-4 w-4" />
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        }
      />

      {/* Summary Cards */}
      <BudgetSummary budget={budgetWithActuals} />

      {/* Category Breakdown */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Category Breakdown</h2>
        <div className="space-y-4 border rounded-lg p-6">
          {budget.allocations.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No category allocations in this budget
            </p>
          ) : (
            budget.allocations.map((allocation) => {
              const category = categories.find((c) => c.id === allocation.categoryId);
              const actual = budgetWithActuals.categoryActuals[allocation.categoryId] || 0;

              if (!category) return null;

              return (
                <BudgetProgress
                  key={allocation.categoryId}
                  categoryName={category.name}
                  color={category.color}
                  allocated={allocation.amount}
                  actual={actual}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Edit Form */}
      <BudgetForm
        open={showEditForm}
        onOpenChange={setShowEditForm}
        onSubmit={handleEdit}
        budget={budget}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Budget</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this budget? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
