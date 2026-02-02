/**
 * CSV Import Type Definitions
 */

export interface CSVColumn {
  index: number;
  name: string;
  sampleValues: string[];
}

export enum FieldType {
  MERCHANT = 'merchant',
  DATE = 'date',
  CREDIT = 'credit',
  DEBIT = 'debit',
  CATEGORY = 'category',
  TAGS = 'tags',
  NOTES = 'notes',
}

export interface ColumnMapping {
  field: FieldType;
  columnIndex: number;
}

export enum DateFormat {
  MM_DD_YYYY = 'MM/DD/YYYY',
  DD_MM_YYYY = 'DD/MM/YYYY',
  YYYY_MM_DD = 'YYYY-MM-DD',
  MM_DD_YYYY_DASH = 'MM-DD-YYYY',
  DD_MM_YYYY_DASH = 'DD-MM-YYYY',
}

export enum ImportStep {
  ACCOUNT_SELECTION = 'account_selection',
  UPLOAD = 'upload',
  COLUMN_MAPPING = 'column_mapping',
  DATE_FORMAT = 'date_format',
  REVIEW = 'review',
  COMPLETE = 'complete',
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ParsedTransactionWithValidation {
  id: string;
  rowNumber: number;
  merchant: string;
  date: Date;
  amount: number;
  type: 'income' | 'expense';
  categoryId?: string;
  tagIds?: string[];
  notes?: string;
  validationErrors: ValidationError[];
}

export interface DateFormatDetectionResult {
  format: DateFormat;
  confidence: number;
  successRate: number;
}
