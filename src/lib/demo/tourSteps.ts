import type { Alignment, Side } from "driver.js";

export interface DemoTourStep {
  id: string;
  /** Route (pathname + optional query) the step lives on. */
  path: string;
  /** `data-tour` attribute of the element to spotlight. Omit for a centred popover. */
  target?: string;
  /** Skip this step (in the direction of travel) if its target never appears. */
  optional?: boolean;
  /** Runs once on arrival, before waiting for the target (e.g. switch a tab). */
  before?: () => void;
  title: string;
  /** Plain text or simple inline HTML. */
  description: string;
  side?: Side;
  align?: Alignment;
}

function clickTab(tabId: string) {
  return () => {
    const button = document.querySelector<HTMLButtonElement>(`[data-tour-tab="${tabId}"]`);
    button?.click();
  };
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  // --- Overview -------------------------------------------------------------
  {
    id: "welcome",
    path: "/",
    title: "Welcome to Simple Finance",
    description:
      "This two-minute tour covers the key features using Alex's sample data. Use <b>Next</b> / <b>Back</b> or your arrow keys. Press Esc to explore on your own. You can restart the tour from the demo bar at any time.",
  },
  {
    id: "overview-pacing",
    path: "/",
    target: "pacing-graph",
    title: "Spending pace",
    description:
      "Month-to-date spending plotted against your typical month, so you can see early if you're running hot. Dining out is a bit ahead of pace this month.",
    side: "bottom",
  },
  {
    id: "overview-month",
    path: "/",
    target: "month-picker",
    title: "Look back at any month",
    description:
      "Every widget follows this month picker. Three months back is Alex's Denver trip, a good example of a one-off spike.",
    side: "bottom",
    align: "end",
  },
  {
    id: "overview-categories",
    path: "/",
    target: "category-breakdown",
    title: "Where the money goes",
    description:
      "Spending by category, with progress against each budget. Needs, wants and savings are tracked separately.",
    side: "left",
  },
  {
    id: "overview-merchants",
    path: "/",
    target: "merchant-analytics",
    title: "Top merchants",
    description: "See who gets the most of your money and how often you visit, like those Merit Coffee runs.",
    side: "top",
  },
  {
    id: "overview-recurring",
    path: "/",
    target: "recurring-calendar",
    title: "Upcoming bills and paydays",
    description: "Rent, subscriptions and paychecks on a calendar, so nothing sneaks up on you.",
    side: "top",
  },
  {
    id: "overview-incoming",
    path: "/",
    target: "incoming-banner",
    optional: true,
    title: "New transactions to review",
    description:
      "Bank alerts that arrived by text or email land here. We'll review them in a moment.",
    side: "bottom",
  },
  {
    id: "navigation",
    path: "/",
    target: "primary-nav",
    title: "Getting around",
    description:
      "Overview, Activity and Budget are one tap away. The menu on the right holds Import, Categories, Tags, Settings and <b>Exit demo</b>.",
    side: "top",
  },

  // --- Activity -------------------------------------------------------------
  {
    id: "activity-overview",
    path: "/transactions",
    target: "transactions-overview",
    title: "Activity",
    description:
      "Every transaction from every card and account in one place. This summary shows income, spending and net for the selected month.",
    side: "bottom",
  },
  {
    id: "activity-toolbar",
    path: "/transactions",
    target: "transactions-toolbar",
    title: "Search and filter",
    description: "Find anything instantly. Filter by type or category, or search by merchant.",
    side: "bottom",
  },
  {
    id: "activity-table",
    path: "/transactions",
    target: "transactions-table",
    title: "Edit any transaction",
    description:
      "Expand a row to change its category, add tags like <i>Vacation</i> or <i>Work Expense</i>, write notes, or exclude it from totals. Try it once the tour ends.",
    side: "top",
  },
  {
    id: "activity-recurring",
    path: "/transactions?tab=recurring",
    target: "recurring-tab",
    title: "Recurring transactions",
    description:
      "Paychecks, rent and subscriptions become transactions automatically. You can pause one (like Alex's Hulu), edit the amount, or add a new schedule.",
    side: "top",
  },

  // --- Import -----------------------------------------------------------------
  {
    id: "import-steps",
    path: "/transactions/import",
    target: "import-steps",
    title: "Import a statement",
    description:
      "Importing takes four steps: choose the card or account, upload a CSV, review what the AI suggests, then import.",
    side: "bottom",
  },
  {
    id: "import-source",
    path: "/transactions/import",
    target: "import-source",
    title: "Pick where it came from",
    description:
      "Choose a card or account. Simple Finance learns each source's habits to categorize better over time. After the tour, pick <b>Chase Sapphire</b> and click <b>Use sample statement</b> to see the AI clean up 14 messy bank descriptions.",
    side: "top",
  },

  // --- Incoming -------------------------------------------------------------
  {
    id: "incoming-workspace",
    path: "/transactions/incoming",
    target: "incoming-summary",
    title: "Capture transactions from bank alerts",
    description:
      "Forward bank texts and emails to a private endpoint. AI reads each alert and extracts the merchant, amount, date and category.",
    side: "bottom",
  },
  {
    id: "incoming-list",
    path: "/transactions/incoming",
    target: "incoming-list",
    title: "Review before import",
    description:
      "Confident matches are ready to go. Low-confidence items, like the Venmo payment, are flagged for a quick fix. Select them and import in one click.",
    side: "top",
  },

  // --- Budget Coach -------------------------------------------------------------
  {
    id: "budget-assessment",
    path: "/budget",
    target: "budget-assessment",
    before: clickTab("assessment"),
    title: "Budget Coach",
    description:
      "Budget Coach studies your last few months, sets aside one-offs like the Denver trip, and gives an honest verdict on your spending.",
    side: "top",
  },
  {
    id: "budget-tabs",
    path: "/budget",
    target: "budget-tabs",
    title: "A plan you can save",
    description:
      "<b>Plan</b> suggests a target for every category, <b>Cuts</b> ranks realistic savings goals, and <b>Framework</b> compares you to the 50/30/20 rule. Save the plan to lock in the month.",
    side: "bottom",
  },
  {
    id: "budget-cuts",
    path: "/budget",
    target: "budget-cuts",
    before: clickTab("cuts"),
    title: "Cut goals",
    description:
      "Ranked by impact and difficulty. Mark them in progress or done as you go, and watch the savings add up.",
    side: "top",
  },
  {
    id: "budget-framework",
    path: "/budget",
    target: "budget-framework",
    before: clickTab("framework"),
    title: "Needs, wants and savings",
    description: "Check how Alex's spending compares to the 50/30/20 guideline, bucket by bucket.",
    side: "top",
  },

  // --- Settings ---------------------------------------------------------------
  {
    id: "settings-incoming",
    path: "/settings",
    target: "settings-incoming",
    title: "Connect your bank alerts",
    description:
      "Choose a default account for incoming alerts, and turn on auto-import for confident matches. Posting tokens are disabled in the demo.",
    side: "top",
  },
  {
    id: "settings-export",
    path: "/settings",
    target: "settings-export",
    title: "Your data is yours",
    description: "Export everything as JSON, or transactions as CSV, whenever you like. This works in the demo too.",
    side: "top",
  },
  {
    id: "finish",
    path: "/",
    title: "You're all set",
    description:
      "Explore freely: edit transactions, import the sample statement, clear the review queue or ask the assistant a question. Everything resets when you close the tab, or click <b>Reset demo</b> in the demo bar.",
  },
];
