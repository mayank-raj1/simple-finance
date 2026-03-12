import { ParsedTransaction } from "../types/import";
import {
  FieldType,
  DateFormat,
  ParsedTransactionWithValidation,
} from '@/lib/types/csvImport';
import { parseDateWithFormat } from './dateFormatDetector';
import { validateTransaction, validateAmount, sanitizeMerchant } from './csvValidator';

/**
 * Parse CSV text from bank statements into transactions
 * Expected format: Date\tDescription\tDebit\tCredit\tCard
 * Example: "2025-12-19\tTIM HORTONS #7558\t9.47\t\t4505****4452"
 *
 * @deprecated Use parseCSVWithMappings for flexible column mapping
 */
export function parseCSV(text: string): ParsedTransaction[] {
  const lines = text.trim().split("\n");
  const transactions: ParsedTransaction[] = [];

  const firstDataLine = lines.find((line) => line.trim().length > 0) || "";
  const delimiter: "," | "\t" = firstDataLine.includes("\t") ? "\t" : ",";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Support both legacy tab-separated exports and standard comma CSV files.
    const columns = delimiter === "\t" ? line.split("\t") : parseCSVLine(line);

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
      rawDescription: description,
      cleanedMerchant: description,
      amount,
      type,
      categorizationConfidence: 0,
      categorizationTier: "red",
      categorizationSource: "default",
      selected: true, // Selected by default
    });
  }

  return transactions;
}

/**
 * Parse CSV content with user-defined column mappings
 */
export function parseCSVWithMappings(
  content: string,
  columnMappings: Map<FieldType, number>,
  dateFormat: DateFormat
): ParsedTransactionWithValidation[] {
  const lines = content.trim().split('\n');
  if (lines.length <= 1) return []; // No data rows

  const transactions: ParsedTransactionWithValidation[] = [];
  const dataLines = lines.slice(1); // Skip header

  dataLines.forEach((line, index) => {
    const rowNumber = index + 2; // +2 because index starts at 0 and we skip header
    const fields = parseCSVLine(line);

    // Skip empty lines
    if (fields.every(f => !f.trim())) return;

    // Extract fields based on mappings
    const merchantIndex = columnMappings.get(FieldType.MERCHANT);
    const dateIndex = columnMappings.get(FieldType.DATE);
    const creditIndex = columnMappings.get(FieldType.CREDIT);
    const debitIndex = columnMappings.get(FieldType.DEBIT);
    const categoryIndex = columnMappings.get(FieldType.CATEGORY);
    const notesIndex = columnMappings.get(FieldType.NOTES);

    // Extract values
    const merchantRaw = merchantIndex !== undefined ? fields[merchantIndex] : '';
    const dateStr = dateIndex !== undefined ? fields[dateIndex] : '';
    const creditStr = creditIndex !== undefined ? fields[creditIndex] : '';
    const debitStr = debitIndex !== undefined ? fields[debitIndex] : '';
    const notes = notesIndex !== undefined ? fields[notesIndex]?.trim() : undefined;

    // Parse merchant
    const merchant = sanitizeMerchant(merchantRaw);

    // Parse date
    const date = parseDateWithFormat(dateStr, dateFormat);

    // Validate and parse amount
    const amountValidation = validateAmount(creditStr, debitStr);

    // Create transaction object
    const transaction: ParsedTransactionWithValidation = {
      id: `temp-${rowNumber}`,
      rowNumber,
      merchant,
      date: date || new Date(), // Fallback to current date if invalid
      amount: amountValidation.amount || 0,
      type: amountValidation.type || 'expense',
      notes,
      validationErrors: [],
    };

    // Add amount validation error if present
    if (!amountValidation.isValid && amountValidation.error) {
      transaction.validationErrors.push(amountValidation.error);
    }

    // Add other validation errors
    const validationErrors = validateTransaction(transaction);
    transaction.validationErrors.push(...validationErrors);

    transactions.push(transaction);
  });

  return transactions;
}

/**
 * Parse a single CSV line, handling quoted fields with commas
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result.map(field => field.trim().replace(/^"|"$/g, ''));
}
