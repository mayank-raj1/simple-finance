/**
 * CSV Column Mapping Utilities
 */

import { CSVColumn, FieldType, ColumnMapping } from '@/lib/types/csvImport';

/**
 * Parse CSV headers and extract sample values from first 4 rows
 */
export function parseCSVHeaders(content: string): CSVColumn[] {
  const lines = content.trim().split('\n');
  if (lines.length === 0) return [];

  const headers = parseCSVLine(lines[0]);
  const sampleRows = lines.slice(1, 5).map(line => parseCSVLine(line));

  return headers.map((name, index) => ({
    index,
    name: name.trim(),
    sampleValues: sampleRows
      .map(row => row[index]?.trim() || '')
      .filter(val => val !== ''),
  }));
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

/**
 * Auto-map columns based on common bank export formats
 */
export function autoMapColumns(columns: CSVColumn[]): Map<FieldType, number> {
  const mappings = new Map<FieldType, number>();

  columns.forEach(column => {
    const nameLower = column.name.toLowerCase();

    // Merchant mapping
    if (
      !mappings.has(FieldType.MERCHANT) &&
      (nameLower.includes('description') ||
        nameLower.includes('merchant') ||
        nameLower.includes('name') ||
        nameLower === 'payee')
    ) {
      mappings.set(FieldType.MERCHANT, column.index);
    }

    // Date mapping
    if (
      !mappings.has(FieldType.DATE) &&
      (nameLower.includes('date') ||
        nameLower === 'trans date' ||
        nameLower === 'posted date' ||
        nameLower === 'transaction date')
    ) {
      mappings.set(FieldType.DATE, column.index);
    }

    // Credit mapping
    if (
      !mappings.has(FieldType.CREDIT) &&
      (nameLower.includes('credit') ||
        nameLower.includes('deposit') ||
        nameLower.includes('income'))
    ) {
      mappings.set(FieldType.CREDIT, column.index);
    }

    // Debit mapping
    if (
      !mappings.has(FieldType.DEBIT) &&
      (nameLower.includes('debit') ||
        nameLower.includes('withdrawal') ||
        nameLower.includes('expense') ||
        nameLower.includes('payment'))
    ) {
      mappings.set(FieldType.DEBIT, column.index);
    }

    // Category mapping (optional)
    if (
      !mappings.has(FieldType.CATEGORY) &&
      nameLower.includes('category')
    ) {
      mappings.set(FieldType.CATEGORY, column.index);
    }

    // Notes mapping (optional)
    if (
      !mappings.has(FieldType.NOTES) &&
      (nameLower.includes('note') ||
        nameLower.includes('memo') ||
        nameLower.includes('comment'))
    ) {
      mappings.set(FieldType.NOTES, column.index);
    }
  });

  return mappings;
}

/**
 * Validate that all required fields are mapped
 */
export function validateMappings(mappings: Map<FieldType, number>): {
  isValid: boolean;
  missingFields: FieldType[];
} {
  const requiredFields = [
    FieldType.MERCHANT,
    FieldType.DATE,
    FieldType.CREDIT,
    FieldType.DEBIT,
  ];

  const missingFields = requiredFields.filter(
    field => !mappings.has(field)
  );

  return {
    isValid: missingFields.length === 0,
    missingFields,
  };
}

/**
 * Convert mappings Map to array format for easier iteration
 */
export function mappingsToArray(
  mappings: Map<FieldType, number>
): ColumnMapping[] {
  return Array.from(mappings.entries()).map(([field, columnIndex]) => ({
    field,
    columnIndex,
  }));
}
