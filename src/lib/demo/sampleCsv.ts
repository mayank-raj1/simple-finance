/**
 * Sample bank statement for the CSV import walkthrough. Rows are dated relative to today and
 * mix merchants the demo "memory" already knows with new ones the scripted AI has to clean up.
 */
const SAMPLE_ROWS: Array<{ daysAgo: number; description: string; debit?: number; credit?: number }> = [
  { daysAgo: 1, description: "SQ *MERIT COFFEE AUSTIN TX", debit: 6.25 },
  { daysAgo: 1, description: "UBER *TRIP HELP.UBER.COM", debit: 18.4 },
  { daysAgo: 2, description: "TRADER JOE S #214 AUSTIN TX", debit: 72.18 },
  { daysAgo: 2, description: "TST* LUCKY ROBOT SUSHI AUSTIN TX", debit: 58.9 },
  { daysAgo: 3, description: "AMZN MKTP US*7Q2LM41K0", debit: 34.99 },
  { daysAgo: 3, description: "BARTON SPRINGS POOL CITY OF AUSTIN", debit: 5 },
  { daysAgo: 4, description: "SHELL OIL 57444221 AUSTIN TX", debit: 44.12 },
  { daysAgo: 4, description: "SQ *THE PEACHED TORTILLA AUSTIN TX", debit: 41.6 },
  { daysAgo: 5, description: "BOOKPEOPLE #0021 AUSTIN TX", debit: 27.5 },
  { daysAgo: 6, description: "HEB ONLINE #0453 AUSTIN TX", debit: 96.44 },
  { daysAgo: 6, description: "ZELLE FROM SAM CARTER - CONCERT TIX", credit: 82.25 },
  { daysAgo: 7, description: "ALAMO DRAFTHOUSE CINEMA SOUTH LAMAR", debit: 31.8 },
  { daysAgo: 8, description: "CVS/PHARMACY #07741 AUSTIN TX", debit: 15.67 },
  { daysAgo: 9, description: "PARKMOBILE AUSTIN DOWNTOWN", debit: 9.5 },
];

function formatDate(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}/${date.getFullYear()}`;
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export const DEMO_SAMPLE_CSV_FILENAME = "chase-sapphire-sample-statement.csv";

export function buildDemoSampleCsv(now: Date = new Date()): string {
  const header = "Date,Description,Debit,Credit,Card";
  const rows = SAMPLE_ROWS.map((row) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - row.daysAgo, 12);
    return [
      formatDate(date),
      csvCell(row.description),
      row.debit !== undefined ? row.debit.toFixed(2) : "",
      row.credit !== undefined ? row.credit.toFixed(2) : "",
      "4147****0932",
    ].join(",");
  });
  return [header, ...rows].join("\n");
}

export function createDemoSampleCsvFile(): File {
  return new File([buildDemoSampleCsv()], DEMO_SAMPLE_CSV_FILENAME, { type: "text/csv" });
}

export function downloadDemoSampleCsv(): void {
  const url = URL.createObjectURL(new Blob([buildDemoSampleCsv()], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = DEMO_SAMPLE_CSV_FILENAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
