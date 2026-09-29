import type { BudgetRole, CategoryClassification, CategoryType } from "@/lib/types/category";

interface BudgetRoleInput {
  classification: CategoryClassification;
  name?: string;
  type: CategoryType;
}

const SAVING_NAMES = new Set(["savings transfer", "investment", "investments"]);
const NEED_NAMES = new Set([
  "fees & charges",
  "groceries",
  "healthcare",
  "insurance",
  "loan payment",
  "phone/internet",
  "rent/mortgage",
  "transportation",
  "utilities",
]);

export function inferBudgetRole(category: BudgetRoleInput): BudgetRole {
  if (category.classification === "income" || category.type === "income") {
    return "income";
  }

  const normalizedName = category.name?.trim().toLowerCase() || "";

  if (SAVING_NAMES.has(normalizedName)) {
    return "saving";
  }

  if (NEED_NAMES.has(normalizedName) || category.type === "fixed") {
    return "need";
  }

  return "want";
}
