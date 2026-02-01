"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Tags } from "lucide-react";
import { useCategories } from "@/lib/hooks/useCategories";
import { CategoryList } from "@/components/categories/CategoryList";
import { CategoryForm } from "@/components/categories/CategoryForm";
import { PageHeader } from "@/components/shared/PageHeader";
import { Category, CategoryClassification } from "@/lib/types/category";
import { toast } from "sonner";

export default function CategoriesPage() {
  const {
    incomeCategories,
    expenseCategories,
    loading,
    addCategory,
    editCategory,
    removeCategory,
  } = useCategories();

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formClassification, setFormClassification] = useState<CategoryClassification>("expense");

  const handleAdd = (classification: CategoryClassification) => {
    setEditingCategory(null);
    setFormClassification(classification);
    setFormOpen(true);
  };

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormClassification(category.classification);
    setFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this category?")) return;

    try {
      await removeCategory(id);
      toast.success("Category deleted");
    } catch (error) {
      toast.error("Failed to delete category");
    }
  };

  const handleSubmit = async (data: any) => {
    if (editingCategory) {
      await editCategory(editingCategory.id, data);
      toast.success("Category updated");
    } else {
      await addCategory(data);
      toast.success("Category created");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Categories"
          description="Organize your transactions with categories"
        />
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Organize your transactions with categories"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Income Categories */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-green-600">Income</CardTitle>
              <CardDescription>Categories for money coming in</CardDescription>
            </div>
            <Button size="sm" onClick={() => handleAdd("income")}>
              <Plus className="mr-1 h-4 w-4" />
              Add
            </Button>
          </CardHeader>
          <CardContent>
            {incomeCategories.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Tags className="mx-auto h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">No income categories yet</p>
              </div>
            ) : (
              <CategoryList
                categories={incomeCategories}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            )}
          </CardContent>
        </Card>

        {/* Expense Categories */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-red-600">Expenses</CardTitle>
              <CardDescription>Categories for money going out</CardDescription>
            </div>
            <Button size="sm" onClick={() => handleAdd("expense")}>
              <Plus className="mr-1 h-4 w-4" />
              Add
            </Button>
          </CardHeader>
          <CardContent>
            {expenseCategories.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Tags className="mx-auto h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">No expense categories yet</p>
              </div>
            ) : (
              <CategoryList
                categories={expenseCategories}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Form Dialog */}
      <CategoryForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={editingCategory || undefined}
        onSubmit={handleSubmit}
        classification={formClassification}
      />
    </div>
  );
}
