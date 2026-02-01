import { ParsedTransaction } from "../types/import";

/**
 * Parse CSV text from bank statements into transactions
 * Expected format: Date\tDescription\tDebit\tCredit\tCard
 * Example: "2025-12-19\tTIM HORTONS #7558\t9.47\t\t4505****4452"
 */
export function parseCSV(text: string): ParsedTransaction[] {
  const lines = text.trim().split("\n");
  const transactions: ParsedTransaction[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Split by tab character
    const columns = line.split("\t");

    // Skip if not enough columns
    if (columns.length < 4) continue;

    const dateStr = columns[0]?.trim();
    const description = columns[1]?.trim();
    const debitStr = columns[2]?.trim();
    const creditStr = columns[3]?.trim();

    // Skip header row or invalid data
    if (!dateStr || dateStr.toLowerCase() === "date") continue;
    if (!description) continue;

    // Parse date
    let date: Date;
    try {
      date = new Date(dateStr);
      if (isNaN(date.getTime())) continue;
    } catch {
      continue;
    }

    // Parse amounts - debit is expense (positive), credit is income (negative)
    let amount = 0;
    let type: "income" | "expense" = "expense";

    if (debitStr && debitStr !== "") {
      const debitAmount = parseFloat(debitStr.replace(/[^0-9.-]/g, ""));
      if (!isNaN(debitAmount)) {
        amount = Math.round(Math.abs(debitAmount) * 100); // Convert to cents, positive
        type = "expense";
      }
    } else if (creditStr && creditStr !== "") {
      const creditAmount = parseFloat(creditStr.replace(/[^0-9.-]/g, ""));
      if (!isNaN(creditAmount)) {
        amount = -Math.round(Math.abs(creditAmount) * 100); // Convert to cents, negative
        type = "income";
      }
    } else {
      // Skip rows with no amount
      continue;
    }

    transactions.push({
      id: crypto.randomUUID(),
      date,
      name: description,
      amount,
      type,
      selected: true, // Selected by default
    });
  }

  return transactions;
}
