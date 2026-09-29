import { Timestamp } from "@/lib/firebase/firestore";
import { getCategories } from "./categoryService";
import { getRules } from "./ruleService";
import { getTags } from "./tagService";
import { getTransactions } from "./transactionService";
import { Transaction } from "../types/transaction";

type SerializableValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | SerializableValue[]
  | { [key: string]: SerializableValue };

type SerializableRecord = Record<string, SerializableValue>;

export interface ExportData {
  exportedAt: string;
  transactions: SerializableRecord[];
  categories: SerializableRecord[];
  tags: SerializableRecord[];
  rules: SerializableRecord[];
}

function isTimestampLike(value: unknown): value is { toDate: () => Date } {
  return (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  );
}

function convertTimestamps<T extends object>(obj: T): SerializableRecord {
  const converted: SerializableRecord = { ...obj } as SerializableRecord;

  Object.keys(converted).forEach((key) => {
    const value = converted[key];

    if (value instanceof Timestamp) {
      converted[key] = value.toDate().toISOString();
      return;
    }

    if (isTimestampLike(value)) {
      try {
        converted[key] = value.toDate().toISOString();
      } catch {
        // Leave value as-is if conversion fails.
      }
    }
  });

  return converted;
}

export async function exportAllData(userId: string): Promise<ExportData> {
  const [transactions, categories, tags, rules] = await Promise.all([
    getTransactions(userId, {}, 10000),
    getCategories(userId),
    getTags(userId),
    getRules(userId),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    transactions: transactions.map((item) => convertTimestamps(item)),
    categories: categories.map((item) => convertTimestamps(item)),
    tags: tags.map((item) => convertTimestamps(item)),
    rules: rules.map((item) => convertTimestamps(item)),
  };
}

export function downloadAsJSON(data: ExportData, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportTransactionsAsCSV(transactions: Transaction[]): string {
  const headers = [
    "Date",
    "Description",
    "Amount",
    "Type",
    "Category",
    "Import Source",
    "Tags",
    "Notes",
  ];

  const rows = transactions.map((transaction) => {
    const date = transaction.date.toDate().toISOString().split("T")[0];
    const amount = transaction.amount / 100;
    const type = transaction.type === "income" ? "Income" : "Expense";

    return [
      date,
      transaction.name || "",
      amount.toFixed(2),
      type,
      transaction.categoryName || "",
      transaction.importSourceName || "",
      Array.isArray(transaction.tagIds) ? transaction.tagIds.join(", ") : "",
      transaction.notes || "",
    ];
  });

  return [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

export function downloadAsCSV(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
