import { getTransactions } from "./transactionService";
import { getCategories } from "./categoryService";
import { getTags } from "./tagService";
import { getBudgets } from "./budgetService";
import { getRules } from "./ruleService";
import { Timestamp } from "firebase/firestore";

export interface ExportData {
  exportedAt: string;
  transactions: any[];
  categories: any[];
  tags: any[];
  budgets: any[];
  rules: any[];
}

// Helper function to convert Firestore Timestamps to ISO strings
function convertTimestamps(obj: any): any {
  if (!obj) return obj;

  const converted: any = { ...obj };

  Object.keys(converted).forEach((key) => {
    const value = converted[key];

    if (value && typeof value === "object" && value instanceof Timestamp) {
      converted[key] = value.toDate().toISOString();
    } else if (value && typeof value === "object" && value.toDate) {
      try {
        converted[key] = value.toDate().toISOString();
      } catch (e) {
        // If conversion fails, leave as is
      }
    }
  });

  return converted;
}

export async function exportAllData(userId: string): Promise<ExportData> {
  const [transactions, categories, tags, budgets, rules] = await Promise.all([
    getTransactions(userId, {}, 10000),
    getCategories(userId),
    getTags(userId),
    getBudgets(userId),
    getRules(userId),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    transactions: transactions.map(convertTimestamps),
    categories: categories.map(convertTimestamps),
    tags: tags.map(convertTimestamps),
    budgets: budgets.map(convertTimestamps),
    rules: rules.map(convertTimestamps),
  };
}

export function downloadAsJSON(data: ExportData, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTransactionsAsCSV(transactions: any[]): string {
  const headers = ["Date", "Description", "Amount", "Type", "Category", "Import Source", "Tags", "Notes"];
  const rows = transactions.map((t) => {
    const date = t.date && t.date.toDate ? t.date.toDate().toISOString().split("T")[0] : t.date;
    const amount = t.amount / 100;
    const type = t.type === "income" ? "Income" : "Expense";

    return [
      date,
      t.name || "",
      amount.toFixed(2),
      type,
      t.categoryName || "",
      t.importSourceName || "",
      Array.isArray(t.tagIds) ? t.tagIds.join(", ") : "",
      t.notes || "",
    ];
  });

  return [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

export function downloadAsCSV(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
