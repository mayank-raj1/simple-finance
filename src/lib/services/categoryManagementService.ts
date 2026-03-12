import { CategoryFormData } from "@/lib/types/category";
import { getCategory, updateCategory } from "./categoryService";
import { syncTransactionCategoryMetadata } from "./transactionService";

export interface CategoryEditSyncResult {
  sync: {
    attempted: boolean;
    updatedCount: number;
    error?: string;
  };
}

export async function updateCategoryAndSyncTransactions(
  userId: string,
  categoryId: string,
  patch: Partial<CategoryFormData>
): Promise<CategoryEditSyncResult> {
  const before = await getCategory(userId, categoryId);
  if (!before) {
    throw new Error("Category not found.");
  }

  await updateCategory(userId, categoryId, patch);

  const nameChanged =
    patch.name !== undefined && patch.name.trim() !== before.name;
  const colorChanged =
    patch.color !== undefined && patch.color !== before.color;

  if (!nameChanged && !colorChanged) {
    return {
      sync: {
        attempted: false,
        updatedCount: 0,
      },
    };
  }

  const after = await getCategory(userId, categoryId);
  if (!after) {
    return {
      sync: {
        attempted: true,
        updatedCount: 0,
        error: "Category updated but could not be reloaded for transaction sync.",
      },
    };
  }

  try {
    const result = await syncTransactionCategoryMetadata(userId, categoryId, {
      categoryName: nameChanged ? after.name : undefined,
      categoryColor: colorChanged ? after.color : undefined,
    });

    return {
      sync: {
        attempted: true,
        updatedCount: result.updatedCount,
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to sync transaction category metadata.";

    return {
      sync: {
        attempted: true,
        updatedCount: 0,
        error: message,
      },
    };
  }
}
