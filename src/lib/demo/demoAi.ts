/**
 * Scripted "AI" used in demo mode. Responses are computed from the visitor's demo data so
 * numbers are consistent with what they see on screen, but no model is called.
 */
import { findDemoMerchant } from "./merchants";

export interface DemoLedgerEntry {
  date: Date;
  type: "income" | "expense";
  amount: number; // cents
  categoryName: string;
  merchant: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function money(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function monthRange(today: Date, offset: number): { start: Date; end: Date; label: string } {
  const start = new Date(today.getFullYear(), today.getMonth() - offset, 1);
  const end = new Date(today.getFullYear(), today.getMonth() - offset + 1, 0, 23, 59, 59, 999);
  return { start, end, label: `${MONTH_NAMES[start.getMonth()]} ${start.getFullYear()}` };
}

function inRange(entry: DemoLedgerEntry, start: Date, end: Date): boolean {
  const time = entry.date.getTime();
  return time >= start.getTime() && time <= end.getTime();
}

function totalsByCategory(entries: DemoLedgerEntry[]): Array<[string, number]> {
  const map = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type !== "expense") continue;
    map.set(entry.categoryName, (map.get(entry.categoryName) ?? 0) + entry.amount);
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
}

function sum(entries: DemoLedgerEntry[], type: "income" | "expense"): number {
  return entries.filter((entry) => entry.type === type).reduce((total, entry) => total + entry.amount, 0);
}

const DEMO_FOOTER =
  "\n\n_Demo mode: this answer is scripted from your sample data. The live app uses Gemini with your real transactions._";

export function buildDemoChatReply(question: string, ledger: DemoLedgerEntry[], today: Date): string {
  const text = question.toLowerCase();
  const lastMonth = monthRange(today, 1);
  const thisMonth = monthRange(today, 0);
  const lastMonthEntries = ledger.filter((entry) => inRange(entry, lastMonth.start, lastMonth.end));
  const thisMonthEntries = ledger.filter((entry) => inRange(entry, thisMonth.start, thisMonth.end));

  if (/coffee|starbucks|latte/.test(text)) {
    const coffee = ledger.filter(
      (entry) => entry.type === "expense" && /coffee|starbucks/i.test(entry.merchant)
    );
    const recent = coffee.filter((entry) => inRange(entry, lastMonth.start, lastMonth.end));
    const total = sum(recent, "expense");
    return (
      `You bought coffee **${recent.length} times** in ${lastMonth.label}, spending **${money(total)}**.\n\n` +
      `- Average cup: ${money(recent.length ? Math.round(total / recent.length) : 0)}\n` +
      `- Brewing at home 3 days a week would save roughly **${money(Math.round(total * 0.4))}/month**.` +
      DEMO_FOOTER
    );
  }

  if (/subscri|recurring|netflix|spotify|gym|equinox/.test(text)) {
    return (
      "Here are your active subscriptions and recurring bills:\n\n" +
      "- **Equinox** — $185.00/mo (your largest discretionary subscription)\n" +
      "- **Netflix** — $15.49/mo\n" +
      "- **Spotify** — $11.99/mo\n" +
      "- **Apple iCloud** — $2.99/mo\n" +
      "- Hulu is **paused** — nice, that saves $17.99/mo.\n\n" +
      "Switching Equinox for a $40/mo gym would free up about **$1,740 a year** toward your emergency fund." +
      DEMO_FOOTER
    );
  }

  if (/save|saving|cut|budget|afford|goal|emergency/.test(text)) {
    const [top1, top2] = totalsByCategory(lastMonthEntries).filter(
      ([name]) => !["Rent/Mortgage", "Investment", "Savings Transfer", "Loan Payment"].includes(name)
    );
    return (
      "A few realistic ways to save more each month:\n\n" +
      (top1 ? `1. **${top1[0]}** was ${money(top1[1])} last month. Trimming 15% saves ~${money(Math.round(top1[1] * 0.15))}.\n` : "") +
      (top2 ? `2. **${top2[0]}** came to ${money(top2[1])}. A weekly cap keeps it in check.\n` : "") +
      "3. **Equinox ($185/mo)** is your priciest subscription — a cheaper gym saves ~$145/mo.\n\n" +
      "Open **Budget Coach** to turn these into a plan with cut goals you can track." +
      DEMO_FOOTER
    );
  }

  if (/income|earn|paycheck|salary|freelance/.test(text)) {
    const income = sum(lastMonthEntries, "income");
    const freelance = lastMonthEntries
      .filter((entry) => entry.type === "income" && entry.categoryName === "Freelance")
      .reduce((total, entry) => total + entry.amount, 0);
    return (
      `In ${lastMonth.label} you brought in **${money(income)}**.\n\n` +
      `- Paychecks from Northwind Labs arrive every other Friday ($2,870.00 each).\n` +
      `- Freelance (Upwork): ${money(freelance)}\n\n` +
      "Your income is consistent, which makes a fixed monthly budget a good fit." +
      DEMO_FOOTER
    );
  }

  if (/this month|so far|pace|on track/.test(text)) {
    const spent = sum(thisMonthEntries, "expense");
    const [top] = totalsByCategory(thisMonthEntries);
    return (
      `So far in ${thisMonth.label} you've spent **${money(spent)}**.\n\n` +
      (top ? `Your biggest category is **${top[0]}** at ${money(top[1])}. ` : "") +
      "Dining out is running a little ahead of your usual pace — check the pacing graph on the Overview." +
      DEMO_FOOTER
    );
  }

  // Default: where did the money go last month?
  const categories = totalsByCategory(lastMonthEntries);
  const spent = sum(lastMonthEntries, "expense");
  const income = sum(lastMonthEntries, "income");
  const lines = categories
    .slice(0, 5)
    .map(([name, amount]) => `- **${name}** — ${money(amount)} (${spent ? Math.round((amount / spent) * 100) : 0}%)`)
    .join("\n");

  return (
    `In ${lastMonth.label} you spent **${money(spent)}** and earned **${money(income)}**, ` +
    `leaving **${money(income - spent)}** after savings and investments.\n\n` +
    `Top categories:\n${lines}\n\n` +
    "Try asking: _\"How can I save more?\"_, _\"What are my subscriptions?\"_ or _\"How much do I spend on coffee?\"_" +
    DEMO_FOOTER
  );
}

export function buildDemoChatTitle(firstMessage: string): string {
  const text = firstMessage.toLowerCase();
  if (/coffee/.test(text)) return "Coffee spending";
  if (/subscri|recurring/.test(text)) return "Subscriptions review";
  if (/save|cut|budget/.test(text)) return "Ways to save";
  if (/income|earn/.test(text)) return "Income overview";
  const words = firstMessage.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/).slice(0, 5);
  return words.length ? words.join(" ") : "New Chat";
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Heuristic merchant cleanup, mirroring what the real AI pipeline returns. */
export function cleanupDemoMerchant(rawDescription: string): {
  cleanedName: string;
  categoryName: string | null;
  confidence: number;
  source: "memory" | "ai" | "fallback";
} {
  const known = findDemoMerchant(rawDescription);
  if (known) {
    return { cleanedName: known.cleanedName, categoryName: known.category, confidence: 0.96, source: "memory" };
  }

  const stripped = rawDescription
    .replace(/^(sq|tst|dd|pp|sp|py)\s*\*\s*/i, "")
    .replace(/\*.*$/, "")
    .replace(/#?\d{3,}.*$/, "")
    .replace(/\b(ca|tx|ny|wa|co|il|fl|austin|inc|llc|pmt|ppd|web|online)\b\.?/gi, "")
    .replace(/[^a-z0-9&' ]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!stripped) {
    return { cleanedName: rawDescription.trim() || "Unknown merchant", categoryName: null, confidence: 0.3, source: "fallback" };
  }

  const guesses: Array<[RegExp, string]> = [
    [/coffee|cafe|espresso|bakery/i, "Dining Out"],
    [/restaurant|grill|pizza|taco|sushi|burger|kitchen|bbq|diner|bar\b/i, "Dining Out"],
    [/market|grocery|foods|mart\b/i, "Groceries"],
    [/gas|fuel|parking|transit|metro|toll/i, "Transportation"],
    [/pharmacy|clinic|dental|health|medical/i, "Healthcare"],
    [/hotel|airline|air\b|travel|inn\b/i, "Travel"],
    [/shop|store|outlet|boutique/i, "Shopping"],
    [/cinema|theatre|theater|ticket|games?/i, "Entertainment"],
  ];
  const guess = guesses.find(([pattern]) => pattern.test(stripped));

  return {
    cleanedName: titleCase(stripped),
    categoryName: guess ? guess[1] : null,
    confidence: guess ? 0.74 : 0.52,
    source: guess ? "ai" : "fallback",
  };
}
