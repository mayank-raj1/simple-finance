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

const TYPE_SECTIONS = [
  { type: "fixed" as const, title: "Fixed Expenses", description: "Recurring bills and commitments", color: "text-blue-500", classification: "expense" as CategoryClassification },
  { type: "variable" as const, title: "Variable Expenses", description: "Day-to-day spending", color: "text-orange-500", classification: "expense" as CategoryClassification },
  { type: "financial" as const, title: "Financial", description: "Fees, loans, savings & investments", color: "text-purple-500", classification: "expense" as CategoryClassification },
  { type: "income" as const, title: "Income", description: "Money coming in", color: "text-green-500", classification: "income" as CategoryClassification },
  { type: "other" as const, title: "Other", description: "Uncategorized", color: "text-gray-400", classification: "expense" as CategoryClassification },
];

export default function CategoriesPage() {
  const {
    categories,
    fixedCategories,
    variableCategories,
    financialCategories,
    incomeCategories,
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

  const getCategoriesForType = (type: string): Category[] => {
    switch (type) {
      case "fixed": return fixedCategories;
      case "variable": return variableCategories;
      case "financial": return financialCategories;
      case "income": return incomeCategories;
      case "other": return categories.filter(c => !c.type || c.type === "other");
      default: return [];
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
        {TYPE_SECTIONS.map((section) => {
          const sectionCategories = getCategoriesForType(section.type);

          return (
            <Card key={section.type}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className={section.color}>{section.title}</CardTitle>
                  <CardDescription>{section.description}</CardDescription>
                </div>
                <Button size="sm" onClick={() => handleAdd(section.classification)}>
                  <Plus className="mr-1 h-4 w-4" />
                  Add
                </Button>
              </CardHeader>
              <CardContent>
                {sectionCategories.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Tags className="mx-auto h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">No categories yet</p>
                  </div>
                ) : (
                  <CategoryList
                    categories={sectionCategories}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                )}
              </CardContent>
            </Card>
          );
        })}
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
