# Simple Finance v2 — Version-Based Release Plan

**Companion to:** Simple Finance v2 — Complete Product Vision Document
**Date:** February 2026
**Principle:** Every version is independently usable. Each release adds a complete, functional layer — not half-finished features.

---

## Version Map Overview

```
v2.0  Core Tracker         — "I can track my income and spending"
v2.1  Smart Transactions   — "My transactions clean and categorize themselves"
v2.2  Manual Budgeting     — "I set budgets and see how I'm doing against them"
v2.3  Visual Insights      — "I can see my spending patterns beautifully"
v2.4  Onboarding & AI Plan — "The app builds a financial plan for me"
v2.5  Goals & Savings      — "I'm saving toward specific things"
v2.6  Bills & Fixed        — "My recurring expenses are tracked and predicted"
v2.7  AI Finance Coach     — "The app proactively helps me improve"
v2.8  Monthly Recaps       — "I get a beautiful end-of-month summary"
v2.9  Polish & Future      — "Everything feels premium and connected"
```

Each version below includes: what the user can do, what gets built, the Firestore changes, the UI pages affected, the effort estimate, and the definition of done.

---

## v2.0 — Core Tracker

**Tagline:** *"I can track my income and spending."*

**What the user experiences:**
The user opens Simple Finance and enters their monthly income. From that point, they add transactions — manually or via CSV import. The dashboard shows how much they've earned, how much they've spent, and what's left. That's it. No budgets, no goals, no AI. Just a clean, opinionated expense tracker built on the new income-based model.

This version is the **foundation rewrite**. It replaces v1's multi-account model with the new income-flow model. Everything else builds on this.

### What Gets Built

**Core Model Changes (Breaking from v1):**
- Remove multi-account system (no more account creation, account balances, account switching)
- Remove transfer tracking between accounts
- Remove net worth snapshots based on account balances
- Introduce monthly income entry (single field, stored per month, editable anytime)
- Transactions now belong to categories, not accounts
- Transactions have an optional `importSource` field (e.g., "TD Visa") instead of an account association — this preserves the credit card concept without tracking balances

**Transaction System (Carried + Modified from v1):**
- Transaction CRUD (create, read, update, delete) — carried forward
- Transaction fields: amount, date, rawDescription, cleanedMerchant (empty for now), category, subcategory, tags, source ("manual" | "csv_import"), importSource (optional string), note, type ("expense" | "income" | "goal_contribution" | "investment"), isRecurring
- Default category list (all categories from the vision doc, hardcoded for now — user customization comes later)
- Transaction list page with filters: date range, category, type, search by merchant/description
- Transaction detail / edit page

**CSV Import (Carried from v1):**
- CSV import wizard with auto-column mapping and date detection — carried forward as-is
- Import source tagging: user names the import source (e.g., "TD Visa", "CIBC Chequing") and it's stored on each imported transaction
- No AI processing yet — raw descriptions stay raw, categories are manually assigned or left blank

**Dashboard (New — Minimal):**
- Monthly income display (with edit button)
- Total spent this month
- Remaining balance (income - spending)
- Simple spending-by-category bar chart (horizontal bars, sorted by amount)
- Recent transactions list (last 10)
- Quick-add transaction button

**Data Export (Carried from v1):**
- JSON and CSV export of transactions

**Auth (Carried from v1):**
- Google OAuth via Firebase — carried forward as-is

### Firestore Schema (v2.0)

```
users/{userId}/
  profile: { name, email, avatar, createdAt, lastActive, currency }
  monthlyIncome/{yearMonth}: { amount, sources: [], updatedAt }
  transactions/{transactionId}: {
    amount, date, type,
    rawDescription, cleanedMerchant: "",
    category, subcategory, tags: [],
    source: "manual" | "csv_import",
    importSource: string | null,
    note, isRecurring: false,
    createdAt, updatedAt
  }
  importSources/{sourceId}: {
    name, type: "credit_card" | "debit" | "manual",
    transactionCount, lastImportAt, createdAt
  }
```

### Pages

```
/                    → Dashboard (income, spent, remaining, category bars, recent txns)
/transactions        → Transaction list with filters
/transactions/[id]   → Transaction detail / edit
/transactions/new    → Add transaction
/transactions/import → CSV import wizard
/settings            → App settings (currency, profile)
/export              → JSON / CSV export
```

### Effort Estimate
**2-3 weeks** — This is the heaviest version because it involves dismantling v1's account system and rebuilding the data model. The transaction CRUD and CSV import carry forward with modifications, but the dashboard, income model, and data migration logic are new.

### Definition of Done
- [ ] User can set monthly income
- [ ] User can create, edit, delete transactions with categories
- [ ] User can import transactions from a CSV and tag the import source
- [ ] Dashboard shows income, total spent, remaining, and category breakdown
- [ ] Google OAuth works
- [ ] Data exports to JSON and CSV
- [ ] No references to "accounts" or "account balances" remain in the UI

---

## v2.1 — Smart Transactions

**Tagline:** *"My transactions clean and categorize themselves."*

**What the user experiences:**
Transactions now feel intelligent. When the user imports a CSV or types a raw description, the merchant name is automatically cleaned up ("POS PURCHASE - TIMS #1234 TORONTO ON" → "Tim Hortons") and a category is suggested. If the user corrects the AI, it remembers for next time. Bulk imports now show a review screen with confidence indicators — green for auto-categorized, yellow for suggested, red for needs input.

### What Gets Built

**Merchant Name Cleanup (Gemini Integration):**
- Service that sends raw merchant descriptions to Gemini 1.5 Flash and receives cleaned names
- Batch mode for CSV imports (send up to 50 at once for efficiency)
- Fallback: if Gemini is unavailable, raw description is kept and flagged for manual cleanup

**Merchant Memory Store:**
- Firestore collection that maps raw descriptions (or patterns) to cleaned names + categories
- Lookup-first pipeline: check memory store before calling Gemini (saves API calls)
- User overrides stored with `source: "user_override"` that take priority over AI
- Use count and recency tracking for memory entries

**Auto-Categorization Pipeline:**
- After merchant cleanup, Gemini suggests a category from the user's category list
- Confidence scoring: > 0.8 auto-apply, 0.5-0.8 suggest with yellow flag, < 0.5 leave blank
- Context-aware: sends the user's recent categorization history and import source to Gemini for better suggestions
- Per-import-source category weighting (learned over time — e.g., if 80% of "TD Visa" transactions are "Shopping", weight that)

**CSV Import Enhancement:**
- Post-import review screen with three tiers:
  - Green rows: high-confidence auto-categorized (merchant cleaned + category assigned)
  - Yellow rows: medium-confidence suggestions (user should verify)
  - Red rows: uncategorized (user must assign)
- Bulk accept / bulk edit actions
- "Apply to all from this merchant" action (one correction fixes all matching rows)

**Rules Engine (Carried from v1):**
- AND/OR condition-based rules for auto-categorization — carried forward
- Rules are applied after AI categorization (rules override AI if there's a conflict)
- Rule actions: categorize, tag, exclude from budget

**Transaction List Enhancement:**
- Merchant names now show cleaned versions (with raw description visible on hover/expand)
- Category shown as colored pill/badge on each transaction row

### Firestore Schema Additions (v2.1)

```
users/{userId}/
  merchantMappings/{mappingId}: {
    rawPattern: string,
    cleanedName: string,
    category: string,
    subcategory: string | null,
    confidence: number,
    source: "ai" | "user_override",
    useCount: number,
    lastUsed: timestamp,
    createdAt: timestamp
  }
  importSources/{sourceId}: {
    ...existing fields,
    categoryWeights: { [category]: number },  // NEW — learned over time
    defaultCategory: string | null             // NEW
  }
  rules/{ruleId}: {
    name, conditions: [], conditionLogic: "AND" | "OR",
    actions: [], isActive: boolean, createdAt
  }
```

### Pages

```
/transactions/import  → Enhanced with review screen (green/yellow/red tiers)
/settings/rules       → Rules engine management (carried from v1)
```

All existing pages get minor updates (merchant names display cleaned versions).

### Effort Estimate
**2 weeks** — Gemini integration is the core work. The merchant memory store and auto-categorization pipeline are the main services. The CSV review screen is a significant UI piece but builds on the existing import wizard.

### Definition of Done
- [ ] Raw merchant descriptions are automatically cleaned via Gemini
- [ ] Transactions are auto-categorized with confidence scores
- [ ] Merchant memory store persists cleanup + category mappings
- [ ] User corrections update the memory store and apply to future transactions
- [ ] CSV import shows green/yellow/red review tiers
- [ ] Rules engine works and overrides AI when applicable
- [ ] Gemini API failure gracefully degrades (raw descriptions kept, manual categorization prompted)

---

## v2.2 — Manual Budgeting

**Tagline:** *"I set budgets and see how I'm doing against them."*

**What the user experiences:**
The user can now set a monthly budget for each spending category. The dashboard evolves from "how much did I spend" to "how much did I spend vs what I planned." Each category shows a progress bar. The budget page gives a full breakdown. This is the manual budgeting experience — the AI-generated budgets come in v2.4.

### What Gets Built

**Category Management:**
- Categories become user-customizable (create, edit, delete, reorder)
- Each category now has a `budgetAmount` field (monthly allocation)
- Category types: "fixed" (bills), "variable" (spending), "financial" (investments/savings), "income"
- Default categories are pre-populated but fully editable
- Category icons and colors (from a preset palette)

**Budget System:**
- Monthly budget view: all categories with allocated amount vs actual spending
- Budget progress bars per category (0-100%, color shifts from green → amber → red)
- Overall budget utilization (total allocated vs total spent)
- Remaining discretionary amount: income - fixed expenses - variable spending = what's left
- Budget carries forward month to month (same allocations unless changed)
- Budget editing: adjust any category's allocation, system warns if total exceeds income

**Dashboard Enhancement:**
- Replace simple category bars with budget-aware progress bars
- Add "Budget Status" section: X of Y categories on track, Z over budget
- Color coding: green (under 70%), amber (70-100%), red (over 100%)

### Firestore Schema Additions (v2.2)

```
users/{userId}/
  categories/{categoryId}: {
    name: string,
    type: "fixed" | "variable" | "financial" | "income",
    icon: string,
    color: string,
    order: number,
    budgetAmount: number,       // NEW — monthly budget allocation
    isDefault: boolean,
    isActive: boolean,
    createdAt: timestamp
  }
```

### Pages

```
/budget              → Monthly budget view (all categories, plan vs actual)
/budget/edit         → Adjust budget allocations (drag sliders or input amounts)
/settings/categories → Category management (create, edit, delete, reorder)
```

Dashboard updated with budget progress bars.

### Effort Estimate
**1.5 weeks** — Relatively straightforward. The category system exists conceptually from v2.0, this version promotes it to a first-class managed entity with budget amounts. The budget view and progress bars are well-defined UI components.

### Definition of Done
- [ ] User can create, edit, delete, and reorder categories
- [ ] Each category can have a monthly budget amount
- [ ] Budget page shows all categories with plan vs actual progress bars
- [ ] Dashboard shows budget status with color-coded indicators
- [ ] System warns when total budget exceeds income
- [ ] Budgets persist month to month

---

## v2.3 — Visual Insights

**Tagline:** *"I can see my spending patterns beautifully."*

**What the user experiences:**
The insights page is the crown jewel — a beautiful, Apple Fitness/Health-inspired analytics experience. The user sees spending trend charts, category breakdowns, month-over-month comparisons, and can drill into any category or merchant to see the full detail. This is where the app starts to feel premium.

### What Gets Built

**Apple Fitness-Style Ring Components (Custom SVG/Recharts):**
- Spending Ring: fills as monthly spending approaches budget limit
- Savings Ring: fills as implicit savings (income - all spending) accumulates toward target
- These two rings appear prominently on the dashboard (goals ring comes in v2.5)
- Rings animate on load with smooth fill transitions
- Tap/click a ring to jump to its detail view

**Trend Charts (Recharts):**
- Monthly spending bar chart: soft rounded bars, color-coded (green/amber/red vs budget), with average line
- Time period toggles: 3M, 6M, 1Y, All
- Income vs spending dual bar chart per month (gap = savings)
- Category trend lines: line chart showing a single category's spending over time
- All charts support tap-to-reveal per-bar/point details

**Summary / Insight Cards:**
- "You've spent $X this month" — mini sparkline of daily spending, comparison to last month
- "Top category: Dining at $X" — mini donut of top 3 categories
- "Your savings rate is X%" — mini trend line of savings rate over 6 months
- Cards are scrollable, order determined by relevance (most impactful data first)

**Drill-Down Views:**
- Category drill-down: tap any category → see all transactions in that category for the period, trend chart for that category over time, average transaction size, top merchants in this category, budget performance
- Merchant drill-down: tap any merchant → see all transactions at that merchant, total spent over time, frequency pattern ("~4 visits/week"), trend line
- Time drill-down: tap any bar in a trend chart → see the full breakdown for that month

**Spending Breakdown Donut Chart:**
- Full-month category breakdown as a donut chart
- Tappable segments that highlight and show the category detail
- Center text shows total spent

### Recharts Component Inventory

| Component | Recharts Base | Custom Work |
|-----------|--------------|-------------|
| Spending Ring | Custom SVG (not Recharts) | Full custom — concentric arcs with rounded caps, animated fill |
| Savings Ring | Custom SVG | Same as above |
| Monthly Bar Chart | `BarChart` + `Bar` | Custom `radius` for rounded bars, per-bar color logic, average `ReferenceLine` |
| Income vs Spending | `BarChart` (grouped) | Two `Bar` components side by side |
| Category Trend Line | `LineChart` + `Line` | `monotone` curve type, gradient area fill |
| Donut Chart | `PieChart` + `Pie` | `innerRadius` for donut, custom active shape on hover |
| Sparklines | `AreaChart` (tiny) | Minimal axes, gradient fill, inline in cards |
| Savings Rate Trend | `LineChart` (small) | Minimal, inside summary card |

### Styling Principles
- Muted card backgrounds (`#fafaf7` or dark mode equivalent)
- Bold data colors from the palette (not Recharts defaults)
- Generous padding inside cards (16-24px)
- Rounded corners on everything (12-16px radius)
- Subtle shadows on cards, no harsh borders
- Animated transitions when switching time periods or drilling down
- System font stack (Inter or SF Pro fallback)

### Pages

```
/insights            → Main insights page (rings, trend charts, summary cards)
/insights/[category] → Category drill-down
/insights/merchant/[merchant] → Merchant drill-down
```

Dashboard heavily updated: rings replace simple progress bars, insight cards appear below.

### Effort Estimate
**3 weeks** — This is the most UI-heavy version. The custom ring SVG components take significant effort to get right (animation, responsive sizing, dark mode). The drill-down views require thoughtful data aggregation logic. The trend charts need proper time-series calculations.

### Definition of Done
- [ ] Spending and savings rings render on dashboard with animated fill
- [ ] Monthly spending bar chart with time period toggles and budget color coding
- [ ] Income vs spending comparison chart
- [ ] Category trend lines
- [ ] Summary/insight cards with sparklines and comparisons
- [ ] Category drill-down with transactions, trend, merchants, budget performance
- [ ] Merchant drill-down with transactions, total, frequency, trend
- [ ] Donut chart for category breakdown
- [ ] All charts support dark mode
- [ ] Smooth animations and transitions throughout

---

## v2.4 — Onboarding & AI Plan

**Tagline:** *"The app builds a financial plan for me."*

**What the user experiences:**
New users (or existing users who want a plan) go through a comprehensive onboarding survey. They answer questions about their age, income, expenses, goals, and preferences. Gemini then generates a complete financial plan: monthly budget allocations per category, investment percentages, savings targets, and priority actions. The user reviews, adjusts, and activates the plan. Their manual budgets from v2.2 are now replaced (or informed) by the AI-generated plan.

### What Gets Built

**Onboarding Survey UI (Multi-Step Flow):**
- Step 1: About You (age, location, employment, household)
- Step 2: Your Income (monthly take-home, consistency, additional sources)
- Step 3: Fixed Expenses (rent, utilities, insurance, loans, subscriptions)
- Step 4: Financial Situation (savings, debt, investments, emergency fund)
- Step 5: Life Goals (visual grid selection, priority ranking, target amounts + dates)
- Step 6: Spending Preferences (what matters most, untouchable categories, risk tolerance, hands-on level)
- Step 7: Review & Generate

Each step is a clean, focused card with 2-3 inputs maximum. Progress bar at top. Back/forward navigation. Data saves per step (user can abandon and resume). Large, friendly input controls — sliders for amounts, visual selectors for goals, drag-to-rank for priorities.

**Gemini Plan Generation:**
- Structured prompt with all survey data + financial guidelines (50/30/20 rule, age-based investment allocation, Canadian tax considerations like TFSA/RRSP)
- Gemini returns structured JSON: budget allocations, investment split, savings rate, debt strategy, goal timelines, priority actions, reasoning
- Error handling: if Gemini fails, show a sensible default plan based on the 50/30/20 rule with manual adjustment
- Plan versioning: each generation is stored with a timestamp, user can regenerate anytime

**Plan Review & Activation UI:**
- Budget allocation view: all categories with AI-recommended amounts, editable by user
- Sankey-style flow diagram: income on left → category buckets on right (visual "where every dollar goes")
- Investment allocation pie chart with recommended percentages
- Goal timelines with estimated completion dates
- "Why this plan" section: AI reasoning in plain language
- Adjustment mode: user can change any amount, system rebalances (or warns if over income)
- "Activate Plan" button: applies all budget amounts to the category system from v2.2

**Plan Evolution Hooks:**
- On income change: prompt to regenerate plan
- Monthly: after accumulating data, Gemini can suggest adjustments (implemented fully in v2.7, but the data pipeline is built here)
- On survey retake: user can update any section and regenerate

### Firestore Schema Additions (v2.4)

```
users/{userId}/
  surveyData: {
    age: number,
    location: string,
    employmentStatus: string,
    householdSize: string,
    monthlyIncome: number,
    incomeType: "consistent" | "variable",
    additionalIncome: number,
    fixedExpenses: { [type]: number },
    existingSavings: string,
    existingDebt: { [type]: number },
    investmentExperience: boolean,
    monthlyInvestment: number,
    emergencyFundStatus: string,
    lifeGoals: [{ name, targetAmount, targetDate, priority }],
    spendingPriority: string,
    untouchableCategories: string[],
    riskTolerance: "conservative" | "moderate" | "aggressive",
    handsOnLevel: string,
    completedAt: timestamp,
    version: number
  }

  financialPlan: {
    monthlyBudget: { [category]: number },
    investmentAllocation: { [type]: number },
    savingsRate: number,
    debtStrategy: string | null,
    goalTimelines: { [goalName]: string },
    priorityActions: string[],
    aiReasoning: string,
    generatedAt: timestamp,
    activatedAt: timestamp | null,
    version: number
  }
```

### Pages

```
/onboarding          → Multi-step survey flow (7 steps)
/onboarding/plan     → Generated plan review, adjustment, and activation
/settings/profile    → View/edit survey data, regenerate plan
```

Budget page (`/budget`) now shows "AI Recommended" badge on categories that match the plan.

### Effort Estimate
**2.5 weeks** — The survey UI is the bulk of the work (7 steps with varied input types, validation, save-per-step, resume capability). The Gemini integration for plan generation is similar to the merchant cleanup work from v2.1 but with a more complex prompt and response parsing. The plan review UI with Sankey diagram is a moderate lift.

### Definition of Done
- [ ] 7-step onboarding survey with save-per-step and resume
- [ ] All input types work: number inputs, sliders, visual grid selectors, drag-to-rank
- [ ] Gemini generates a complete financial plan from survey data
- [ ] Plan review page shows all allocations with editable amounts
- [ ] Sankey diagram visualizes income flow to categories
- [ ] User can activate the plan, which populates budget amounts
- [ ] Plan can be regenerated from settings
- [ ] Fallback plan works when Gemini is unavailable
- [ ] Onboarding state is tracked (completed vs not, prompt shown to new users)

---

## v2.5 — Goals & Savings

**Tagline:** *"I'm saving toward specific things."*

**What the user experiences:**
The user creates savings goals ("Vacation — $3,000 by December", "Emergency Fund — $10,000"). Each goal gets its own ring on the goals page. The user can contribute to goals, which creates transactions in the system. The dashboard now shows three rings: spending, savings, and goals. Goal progress is tracked over time and the system shows whether the user is on pace.

### What Gets Built

**Goals System:**
- Create goal: name, target amount, target date (optional), monthly contribution (auto-suggested from plan or manual), color, icon
- Goal contributions recorded as transactions with `type: "goal_contribution"` and `goalId` reference
- Goal progress calculated from sum of all contribution transactions
- Goal states: active, paused, completed
- Completion triggers celebration animation (confetti or equivalent)
- Goals can be edited, paused, or deleted (contributions remain as transactions)

**Goals Ring (Third Ring on Dashboard):**
- Fills based on aggregate goal progress: average completion percentage across all active goals
- Or: fills based on "are you on pace this month?" — have you contributed the planned amount?
- Appears alongside spending and savings rings as the third concentric ring

**Goals Dashboard Page:**
- Ring stack: all active goals as individual rings (each with its own color)
- Goal cards: name, progress bar, current amount / target amount, estimated completion date, pace indicator (on track / behind / ahead)
- Contribution history per goal
- Completed goals archive

**Auto-Allocation Prompt:**
- At month start (or when user logs in during first week), prompt:
  - "Ready to allocate savings? Your plan suggests: [Goal A: $X, Goal B: $Y]"
  - [Allocate All] [Adjust] [Skip]
- "Allocate All" creates contribution transactions automatically

**Integration with Financial Plan:**
- If the user activated a plan in v2.4, goal contribution amounts are pre-filled from the plan
- Goals created during onboarding (life goals from the survey) are automatically set up

### Firestore Schema Additions (v2.5)

```
users/{userId}/
  goals/{goalId}: {
    name: string,
    targetAmount: number,
    targetDate: timestamp | null,
    monthlyContribution: number,
    currentProgress: number,         // cached, recalculated from transactions
    color: string,
    icon: string,
    status: "active" | "paused" | "completed",
    completedAt: timestamp | null,
    createdAt: timestamp
  }
```

Transaction schema extended:
```
  transactions/{transactionId}: {
    ...existing fields,
    goalId: string | null,           // NEW — links contribution to a goal
    isInvestment: boolean            // NEW — marks investment contributions
  }
```

### Pages

```
/goals           → Goals dashboard (rings, cards, progress)
/goals/[id]      → Goal detail (history, projections, pace)
/goals/new       → Create new goal
```

Dashboard updated: three-ring display (spending, savings, goals).

### Effort Estimate
**2 weeks** — The goals CRUD is straightforward. The individual goal ring components reuse the ring SVG work from v2.3 with per-goal coloring. The auto-allocation prompt is a small but polished feature. The main complexity is ensuring goal contribution transactions integrate cleanly with the existing transaction system and budget calculations.

### Definition of Done
- [ ] User can create, edit, pause, and complete goals
- [ ] Goal contributions create transactions that appear in the transaction list
- [ ] Goals page shows individual rings with progress and pace indicators
- [ ] Dashboard shows three-ring display (spending, savings, goals)
- [ ] Auto-allocation prompt appears at month start
- [ ] Completing a goal triggers a celebration animation
- [ ] Goals from the onboarding survey (v2.4) are auto-created
- [ ] Contribution history visible on goal detail page

---

## v2.6 — Bills & Fixed Expenses

**Tagline:** *"My recurring expenses are tracked and predicted."*

**What the user experiences:**
The user can register recurring bills (rent, utilities, subscriptions, loan payments). The app tracks which bills have been paid this month, shows upcoming due dates, and predicts next month's fixed expenses. Bills are separated from variable spending in the budget view, giving a clearer picture of discretionary income.

### What Gets Built

**Bill Management:**
- Create bill: name, amount, due day of month, frequency (monthly, quarterly, annual), category, auto-pay toggle
- Bill list with status: paid this period / upcoming / overdue
- Auto-detection: when a transaction matches a bill (by merchant and approximate amount), it's linked to that bill and marked as paid
- Manual mark-as-paid for bills that aren't auto-detected
- Edit and delete bills

**Bill Integration with Budget:**
- Bills are the "fixed" portion of the budget, separated visually from variable spending
- Budget view now has two sections: "Fixed (Bills)" and "Variable (Discretionary)"
- Discretionary budget = Income - Total Bills - Financial allocations (investments, goals)
- This makes it very clear: "After bills, you have $X to spend this month"

**Upcoming Bills Display:**
- Dashboard widget: "3 bills due this week" with names, amounts, dates
- Calendar-style view on the bills page showing the month with bill due dates marked
- Overdue bills highlighted in red with alert

**Recurring Transaction Enhancement:**
- Recurring detection from v1 carries forward
- Detected recurring transactions can be promoted to bills with one click
- New transactions that match a bill pattern are auto-linked

### Firestore Schema Additions (v2.6)

```
users/{userId}/
  bills/{billId}: {
    name: string,
    amount: number,
    dueDay: number,              // day of month (1-31)
    frequency: "monthly" | "quarterly" | "annual",
    category: string,
    isAutoPay: boolean,
    lastPaidDate: timestamp | null,
    lastPaidTransactionId: string | null,
    isActive: boolean,
    createdAt: timestamp
  }
```

### Pages

```
/bills           → Bill list with status, upcoming calendar, overdue alerts
```

Dashboard updated: upcoming bills widget.
Budget page updated: fixed vs variable sections.

### Effort Estimate
**1.5 weeks** — Bill CRUD is simple. The auto-matching logic (linking transactions to bills) is the most complex piece. The calendar view and budget integration are moderate UI work. Recurring detection already exists from v1.

### Definition of Done
- [ ] User can create, edit, and delete recurring bills
- [ ] Bills page shows paid/upcoming/overdue status for current period
- [ ] Transactions auto-match to bills when merchant and amount are close
- [ ] Budget view separates fixed (bills) from variable (discretionary)
- [ ] Dashboard shows upcoming bills widget
- [ ] Overdue bills are highlighted with alerts
- [ ] Recurring transactions can be promoted to bills
- [ ] "Discretionary remaining" calculation accounts for bills

---

## v2.7 — AI Finance Coach

**Tagline:** *"The app proactively helps me improve."*

**What the user experiences:**
The app now actively watches the user's spending and surfaces alerts, suggestions, and encouragement. The user sees notification-style cards on their dashboard: overspending warnings, positive reinforcement, goal nudges, and trend insights. There's also an enhanced AI chat assistant that has full context on the user's plan, goals, bills, and spending history.

### What Gets Built

**Proactive Alert Engine:**
- Background service that runs when the user opens the app (or on a schedule via Gemini)
- Analyzes: current month's spending vs budget, goal contribution pace, bill payment status, spending anomalies vs 6-month averages, category trends
- Generates alerts with severity levels: info, warning, critical, celebration
- Alert types:
  - **Overspending:** "Dining is at 80% of budget and it's only the 15th"
  - **Anomaly:** "Shopping spending is 45% above your 6-month average"
  - **Positive:** "Grocery spending down for 3rd month in a row"
  - **Goal nudge:** "Haven't contributed to Vacation Fund in 3 weeks"
  - **Goal celebration:** "Emergency Fund is 3 months ahead of schedule!"
  - **Trend:** "Overall spending has crept up 5% each month for 3 months"
  - **Subscription:** "New subscription detected: Disney+ ($12.99/month)"
- Alerts appear as cards on the dashboard, dismissable, with optional actions

**Alert Deduplication & Throttling:**
- Don't repeat the same alert within 7 days
- Maximum 3-5 active alerts at a time (prioritized by severity and relevance)
- Dismissed alerts are stored (don't regenerate the same one)
- Alert expiry: alerts older than the current month are auto-archived

**Enhanced AI Chat (Carried from v1, Expanded):**
- Chat assistant now has full context: transactions, budget, plan, goals, bills, survey data, recent alerts
- Can answer:
  - "How much did I spend on dining this year?"
  - "Am I on track for my vacation goal?"
  - "What if I reduce dining by $100/month?"
  - "Why did you recommend $400 for groceries?"
  - "I got a $500 bonus — where should I put it?"
  - "Should I pay off my credit card or save more?"
- What-if scenario support: user proposes a change, AI calculates the impact on goals and budget
- Plan adjustment suggestions: "Based on 3 months of data, your grocery budget could be reduced by $50. Want to reallocate to your vacation fund?"

**Budget Adjustment Suggestions:**
- After 2-3 months of data, Gemini can identify categories where the user consistently under or overspends
- Suggestions appear as a special alert type: "You've underspent on Transportation for 3 months. Consider reducing the budget by $50 and adding it to [Goal]."
- User can accept (one-click budget update) or dismiss

### Firestore Schema Additions (v2.7)

```
users/{userId}/
  insights/{insightId}: {
    type: "overspending" | "anomaly" | "positive" | "goal_nudge" |
          "goal_celebration" | "trend" | "subscription" | "budget_suggestion",
    severity: "info" | "warning" | "critical" | "celebration",
    title: string,
    message: string,
    actionType: string | null,        // e.g., "navigate_to_goal", "adjust_budget"
    actionPayload: object | null,     // e.g., { goalId: "..." } or { category: "dining", newAmount: 150 }
    isRead: boolean,
    isDismissed: boolean,
    generatedAt: timestamp,
    expiresAt: timestamp
  }
```

### Pages

```
/coach           → AI chat assistant (enhanced with full financial context)
```

Dashboard updated: alert cards section (below rings, above insight cards).

### Effort Estimate
**2.5 weeks** — The alert engine is the most complex piece: it needs to analyze multiple data dimensions, generate meaningful alerts, avoid noise, and deduplicate. The chat enhancement is moderate (expanding the system prompt with more context). Budget adjustment suggestions require comparing actuals to budgets across multiple months.

### Definition of Done
- [ ] Proactive alerts appear on the dashboard based on spending patterns
- [ ] Alert types cover: overspending, anomalies, positive reinforcement, goal nudges, trends
- [ ] Alerts are deduplicated and throttled (no spam)
- [ ] Alerts are dismissable and have optional actions
- [ ] AI chat has full financial context (plan, goals, bills, spending history)
- [ ] Chat supports what-if scenarios
- [ ] Budget adjustment suggestions appear after 2-3 months of data
- [ ] One-click budget adjustment from suggestion alerts

---

## v2.8 — Monthly Recaps

**Tagline:** *"I get a beautiful end-of-month summary."*

**What the user experiences:**
At the start of each new month, the user is greeted with a polished monthly recap — a swipeable card deck (like Instagram Stories) that summarizes the previous month. Total income, total spent, budget performance, top categories, biggest transaction, trends vs previous months, goal progress, savings rate, a financial health score, and one AI-generated suggestion for the next month.

### What Gets Built

**Monthly Recap Generation (Gemini):**
- Triggered on the first app open of a new month (or manually from the recaps page)
- Sends to Gemini: full month's transaction data, budget allocations, goal progress, previous month comparison, 6-month trends
- Gemini returns structured recap: executive summary, budget performance, category breakdown, biggest transaction, month-over-month trend, goal progress, suggestion, health score (1-100)

**Recap Card Deck UI:**
- Card 1: Title card — "[Month] Recap" with total income, total spent, total saved
- Card 2: Budget performance ring — were you over or under? Which categories exceeded?
- Card 3: Category breakdown donut chart with top 3 highlighted
- Card 4: Trend comparison — this month vs last 3 months average (bar chart)
- Card 5: Goal progress — each goal with progress change this month
- Card 6: Savings rate — trend line over last 6 months with this month highlighted
- Card 7: Financial health score — large number with change indicator (up/down arrow)
- Card 8: AI suggestion — one actionable recommendation for next month

Deck is swipeable (horizontal) with dot indicators. Each card has a subtle entrance animation. The deck can be dismissed and accessed again from the recaps page.

**Historical Recaps:**
- All generated recaps are stored and accessible from `/recap`
- User can browse past months and see how their financial health has evolved
- Year-in-review option: "2026 Year in Review" recap that aggregates all 12 months (generated in January of the following year)

### Firestore Schema Additions (v2.8)

```
users/{userId}/
  monthlyRecaps/{yearMonth}: {
    summary: string,
    totalIncome: number,
    totalSpent: number,
    totalSaved: number,
    budgetPerformance: {
      overall: "under" | "on_track" | "over",
      overCategories: [{ name, allocated, actual }],
      underCategories: [{ name, allocated, actual }]
    },
    categoryBreakdown: [{ name, amount, percentage }],
    topCategories: [{ name, amount }],
    biggestTransaction: { merchant, amount, category, date },
    trend: {
      vsLastMonth: number,       // percentage change
      vs3MonthAvg: number,
      savingsRateChange: number
    },
    goalProgress: [{ goalId, name, progressChange, currentTotal, target }],
    savingsRate: number,
    healthScore: number,          // 1-100
    suggestion: string,
    generatedAt: timestamp
  }
```

### Pages

```
/recap           → Recap list (all months) + current month deck
/recap/[yearMonth] → Specific month's recap card deck
```

Dashboard updated: "Your January recap is ready!" banner when a new recap is available.

### Effort Estimate
**1.5 weeks** — The Gemini integration follows the same pattern as plan generation. The card deck UI is the main creative work (swipeable cards with animations and varied chart types per card). Historical storage is straightforward.

### Definition of Done
- [ ] Monthly recap auto-generates on first app open of a new month
- [ ] Recap appears as a swipeable card deck with 7-8 cards
- [ ] Each card has appropriate visualization (ring, donut, bar chart, line chart, score)
- [ ] Cards animate on entrance
- [ ] Recaps are stored and browsable historically
- [ ] Dashboard shows banner when a new recap is available
- [ ] Financial health score is calculated and displayed with trend
- [ ] AI suggestion is specific and actionable (not generic)

---

## v2.9 — Polish & Future Foundations

**Tagline:** *"Everything feels premium and connected."*

**What the user experiences:**
This version ties all loose ends together. Animations are polished, edge cases are handled, performance is optimized, and the foundation for future features (credit card recommendations, shared households) is laid. The app feels cohesive — every page knows about every other page, and the AI references the user's complete financial picture.

### What Gets Built

**Cross-Feature Integration:**
- Insights page shows alerts from the coach (v2.7) alongside trend charts
- Goal detail pages show related alerts ("You're behind on this goal")
- Budget page shows AI suggestions inline ("Gemini recommends reducing this by $50")
- Transaction detail shows which goal or bill it's linked to
- Everything links to everything: tap a category in insights → see the budget for it → see the goal funded by underspending in it

**Performance Optimization:**
- Lazy loading for chart components (Recharts bundles are heavy)
- Firestore query optimization: composite indexes for common queries (transactions by category + date range)
- Caching: merchant memory lookups cached in-memory during session
- Pagination for transaction lists (infinite scroll with Firestore cursors)
- Image/SVG optimization for ring components
- Bundle size audit and code splitting per route

**Dark Mode Polish:**
- All custom chart components (rings, cards, sparklines) tested in dark mode
- Color palette adjustments for readability in dark mode
- Consistent dark mode across every page and component

**Error Handling & Edge Cases:**
- Gemini API failure graceful degradation across all features (merchant cleanup, plan generation, recaps, alerts)
- Empty states for every page (no transactions yet, no goals yet, no recaps yet)
- Onboarding flow handles partial completion and resume
- Currency formatting consistent everywhere
- Zero-income month handling (user didn't set income — prompt vs assume last month)
- Goal completion cascade (goal completed → freed-up budget → suggestion to reallocate)

**Accessibility:**
- Keyboard navigation for all interactive elements
- Screen reader labels for charts and rings
- Color-blind friendly alternatives (patterns in addition to colors)
- Focus management in the onboarding flow and modals

**Data Migration (If Applicable):**
- If there are v1 users: migration script that converts multi-account transactions to the new model
- Account names become import sources
- Account balances are archived (not deleted, but no longer active)

**Future Foundations (Not User-Facing):**
- Service recommendation data model (for credit card recs in future)
- Shared household invitation system (data model only, no UI yet)
- Push notification service worker registration (for future PWA notifications)
- Analytics event tracking (for understanding which features users engage with)

### Pages

No new pages. All existing pages receive polish, performance improvements, and cross-linking.

### Effort Estimate
**2 weeks** — Spread across many small improvements rather than one large feature. Performance work and edge case handling often take longer than expected. Dark mode polish for custom components is tedious but necessary.

### Definition of Done
- [ ] Every page links contextually to related pages (insights ↔ budget ↔ goals ↔ coach)
- [ ] Lighthouse performance score > 90 on all routes
- [ ] All Gemini features degrade gracefully when API is unavailable
- [ ] Every page has a polished empty state
- [ ] Dark mode works flawlessly across all custom components
- [ ] Keyboard navigation works throughout the app
- [ ] No unhandled edge cases in financial calculations (zero income, zero budget, etc.)
- [ ] Bundle size optimized with route-level code splitting

---

## Summary Table

| Version | Name | Tagline | Key Deliverables | Effort | Cumulative |
|---------|------|---------|-----------------|--------|------------|
| v2.0 | Core Tracker | Track income and spending | Income model, transactions, CSV, dashboard | 2.5 wk | 2.5 wk |
| v2.1 | Smart Transactions | Auto-clean and categorize | Gemini cleanup, merchant memory, auto-categorize | 2 wk | 4.5 wk |
| v2.2 | Manual Budgeting | Set budgets, track progress | Category management, budget view, progress bars | 1.5 wk | 6 wk |
| v2.3 | Visual Insights | See patterns beautifully | Rings, trend charts, drill-downs, insight cards | 3 wk | 9 wk |
| v2.4 | Onboarding & Plan | AI builds your plan | 7-step survey, Gemini plan generation, review UI | 2.5 wk | 11.5 wk |
| v2.5 | Goals & Savings | Save toward specific things | Goals CRUD, goal rings, auto-allocation, contributions | 2 wk | 13.5 wk |
| v2.6 | Bills & Fixed | Track recurring expenses | Bill management, auto-matching, budget separation | 1.5 wk | 15 wk |
| v2.7 | AI Finance Coach | Proactive financial help | Alert engine, enhanced chat, what-if, budget suggestions | 2.5 wk | 17.5 wk |
| v2.8 | Monthly Recaps | Beautiful monthly summaries | Recap generation, card deck UI, health score, history | 1.5 wk | 19 wk |
| v2.9 | Polish & Future | Premium feel, everything connected | Cross-linking, performance, dark mode, accessibility, edge cases | 2 wk | 21 wk |

**Total estimated effort: ~21 weeks (~5 months)**

---

## Version Dependency Chain

```
v2.0 Core Tracker
  └──→ v2.1 Smart Transactions (needs transaction system)
         └──→ v2.2 Manual Budgeting (needs categories working)
                ├──→ v2.3 Visual Insights (needs budget + transaction data)
                │     └──→ v2.8 Monthly Recaps (needs insights infrastructure)
                └──→ v2.4 Onboarding & Plan (needs budget system to populate)
                       ├──→ v2.5 Goals & Savings (needs plan for auto-suggestions)
                       │     └──→ v2.6 Bills & Fixed (needs goals for budget separation)
                       └──→ v2.7 AI Finance Coach (needs plan + goals + budget + transactions)
                              └──→ v2.9 Polish (needs everything built)
```

Each version is independently usable:
- **v2.0:** Functional expense tracker
- **v2.1:** Smart expense tracker with AI cleanup
- **v2.2:** Budgeted expense tracker
- **v2.3:** Beautiful analytics + budgeted tracker
- **v2.4:** AI-planned personal finance tool
- **v2.5:** Goal-oriented finance tool
- **v2.6:** Complete bill + budget + goal finance tool
- **v2.7:** AI-coached personal finance app
- **v2.8:** Full-featured with monthly reviews
- **v2.9:** Polished, production-grade personal finance coach

---

*This release plan is a companion to the Simple Finance v2 Vision Document. Both documents should be referenced together for development planning.*
