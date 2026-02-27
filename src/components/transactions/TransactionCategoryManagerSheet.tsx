"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Sparkles, Tags } from "lucide-react";
import { toast } from "sonner";
import { useCategories } from "@/lib/hooks/useCategories";
import { Category, CategoryFormData, CategoryType } from "@/lib/types/category";
import { CategoryForm } from "@/components/categories/CategoryForm";
import { CategoryList } from "@/components/categories/CategoryList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface TransactionCategoryManagerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type CategoryClassificationFilter = "all" | "expense" | "income";

const GROUPS: Array<{ type: CategoryType; title: string }> = [
  { type: "fixed", title: "Fixed" },
  { type: "variable", title: "Variable" },
  { type: "financial", title: "Financial" },
  { type: "income", title: "Income" },
  { type: "other", title: "Other" },
];

function buildInitialForType(type: CategoryType): Partial<CategoryFormData> {
  return {
    type,
    classification: type === "income" ? "income" : "expense",
    budgetAmount: 0,
    isActive: true,
  };
}

export function TransactionCategoryManagerSheet({
  open,
  onOpenChange,
}: TransactionCategoryManagerSheetProps) {
  const { categories, loading, addCategory, editCategory, removeCategory, toggleActive } =
    useCategories();

  const [search, setSearch] = useState("");
  const [classificationFilter, setClassificationFilter] =
    useState<CategoryClassificationFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [createType, setCreateType] = useState<CategoryType>("variable");

  const existingNames = useMemo(() => categories.map((category) => category.name), [categories]);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.filter((category) => {
      const matchesClassification =
        classificationFilter === "all" || category.classification === classificationFilter;
      const matchesSearch =
        !query ||
        category.name.toLowerCase().includes(query) ||
        category.type.toLowerCase().includes(query);

      return matchesClassification && matchesSearch;
    });
  }, [categories, classificationFilter, search]);

  const grouped = useMemo(() => {
    return GROUPS.map((group) => ({
      ...group,
      categories: filteredCategories
        .filter((category) => category.type === group.type)
        .slice()
        .sort((a, b) => a.order - b.order),
    })).filter((group) => group.categories.length > 0);
  }, [filteredCategories]);

  const metrics = useMemo(
    () => ({
      active: categories.filter((category) => category.isActive).length,
      expense: categories.filter((category) => category.classification === "expense").length,
      income: categories.filter((category) => category.classification === "income").length,
    }),
    [categories]
  );

  const openCreate = (type: CategoryType) => {
    setEditing(null);
    setCreateType(type);
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setCreateType(category.type);
    setFormOpen(true);
  };

  const handleSubmit = async (data: CategoryFormData) => {
    if (editing) {
      const result = await editCategory(editing.id, data);
      toast.success("Category updated.");
      if (result.sync.error) {
        toast.error("Category updated, but existing transactions could not be refreshed.");
      } else if (result.sync.attempted && result.sync.updatedCount > 0) {
        toast.success(`Updated ${result.sync.updatedCount} transactions.`);
      }
      return;
    }

    await addCategory(data);
    toast.success("Category created.");
  };

  const handleDelete = async (categoryId: string) => {
    const confirmed = window.confirm(
      "Delete this custom category?\n\nExisting transactions will keep their saved category labels unless you reassign them manually."
    );
    if (!confirmed) return;

    try {
      await removeCategory(categoryId);
      toast.success("Category deleted.");
    } catch {
      toast.error("Failed to delete category.");
    }
  };

  const handleToggle = async (categoryId: string, isActive: boolean) => {
    try {
      await toggleActive(categoryId, isActive);
      toast.success(isActive ? "Category enabled." : "Category hidden from pickers.");
    } catch {
      toast.error("Failed to update category status.");
    }
  };

  const initialFormData: Partial<CategoryFormData> | undefined = editing
    ? {
        name: editing.name,
        color: editing.color,
        icon: editing.icon,
        type: editing.type,
        classification: editing.classification,
        budgetAmount: editing.budgetAmount / 100,
        isActive: editing.isActive,
      }
    : buildInitialForType(createType);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="border-b bg-gradient-to-b from-muted/60 to-background">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <SheetTitle className="flex items-center gap-2 text-lg">
                  <Tags className="h-4 w-4 text-primary" />
                  Category Control Panel
                </SheetTitle>
                <SheetDescription>
                  Manage transaction categories without leaving this page.
                </SheetDescription>
              </div>
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="h-3 w-3" />
                In-Context
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3">
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">Active</p>
                <p className="text-lg font-semibold">{metrics.active}</p>
              </div>
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">Expense</p>
                <p className="text-lg font-semibold">{metrics.expense}</p>
              </div>
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">Income</p>
                <p className="text-lg font-semibold">{metrics.income}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-3">
              <Button size="sm" onClick={() => openCreate("variable")}>
                <Plus className="mr-2 h-4 w-4" />
                New Expense Category
              </Button>
              <Button size="sm" variant="outline" onClick={() => openCreate("income")}>
                <Plus className="mr-2 h-4 w-4" />
                New Income Category
              </Button>
            </div>
          </SheetHeader>

          <div className="border-b p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search categories by name or type..."
                className="pl-9"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["all", "expense", "income"] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={classificationFilter === option ? "default" : "outline"}
                  onClick={() => setClassificationFilter(option)}
                  className="capitalize"
                >
                  {option}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
              </div>
            ) : grouped.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center">
                <p className="font-medium">No categories match your filters.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Clear the search or add a new category from the actions above.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {grouped.map((group) => (
                  <section
                    key={group.type}
                    className="rounded-xl border bg-card/50 p-3 shadow-sm"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold">{group.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          {group.categories.length} categories
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openCreate(group.type)}
                      >
                        <Plus className="mr-1 h-4 w-4" />
                        Add
                      </Button>
                    </div>

                    <CategoryList
                      categories={group.categories}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                      onToggleActive={handleToggle}
                      compact
                    />
                  </section>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <CategoryForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={initialFormData}
        onSubmit={handleSubmit}
        existingNames={existingNames}
      />
    </>
  );
}
