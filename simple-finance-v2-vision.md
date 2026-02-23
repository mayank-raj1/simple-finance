# Simple Finance v2 — Complete Product Vision Document

**Version:** 1.0
**Date:** February 2026
**Status:** Vision & Pre-Planning
**Tech Stack:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, Radix UI, Recharts, Firebase Firestore, Google OAuth, Gemini 1.5 Flash, Zod

---

## 1. The Shift: From Expense Tracker to Personal Finance Coach

### 1.1 What Simple Finance v1 Was

Simple Finance v1 was a production-ready personal finance app focused on **tracking and organizing**. It mirrored the user's real bank structure with multi-account support (Checking, Savings, Credit Card, Cash), full transaction CRUD, CSV import, transfer tracking, and net worth snapshots. It had budgeting, reports, recurring transaction detection, and AI features for categorization and merchant cleanup. It was a competent expense tracker with 83+ components, 14 custom hooks, and 2300+ lines of service logic.

The core assumption of v1 was: *"The user wants to see exactly what their bank sees, organized better."*

### 1.2 What Simple Finance v2 Becomes

v2 fundamentally changes the relationship between the user and their money. Instead of mirroring bank accounts, it becomes a **financial coach that starts from income and tracks where every dollar flows**.

The core assumption of v2 is: *"The user wants to know if they're spending well, saving enough, and moving toward their life goals — not just see their transactions in a prettier format."*

This is a philosophy shift from **reactive tracking** (what happened) to **proactive coaching** (what should happen, what is happening, and what to do about it).

### 1.3 Competitive Positioning

Simple Finance v2 sits at the intersection of several existing products, taking the best ideas from each:

- **From YNAB:** The zero-based budgeting philosophy — every dollar gets a job. But simplified. YNAB requires the user to manually assign every dollar every month. v2 uses AI to generate the budget and only asks the user to confirm or adjust.
- **From Cleo:** The proactive AI coach personality — don't wait for the user to ask, surface insights automatically. Cleo's chatbot makes finance feel approachable. v2 adopts this proactive alerting pattern.
- **From Apple Fitness / Health:** The visual language of rings, trends, and drill-downs. Apple proved that complex data (health metrics) can be made beautiful and motivating. v2 applies this same design language to financial data.
- **From Monarch Money:** Weekly recaps, AI assistant with full financial context, and clean UI. Monarch charges $14.99/month for features v2 will offer as a personal project.
- **From ProjectionLab:** Life goal modeling and long-term financial planning. ProjectionLab lets users model their entire financial future. v2 borrows the onboarding-driven planning approach but keeps it simpler and AI-assisted.
- **From Simplifi by Quicken:** The spending plan concept — income minus bills minus goals equals what's left to spend. This is the exact mental model v2 adopts.

---

## 2. Core Money Model Change

### 2.1 v1 Model (Being Replaced)

```
Multiple Accounts (Checking, Savings, Credit Card, Cash)
    → Each has a balance
    → Transactions belong to accounts
    → Transfers move money between accounts
    → Net worth = sum of all account balances
```

This model required the user to maintain account balances, reconcile transfers, and think in terms of "which account is this in?" It was accurate but created friction and complexity.

### 2.2 v2 Model (New)

```
Monthly Income (user enters once, can update anytime)
    ├── Fixed Expenses / Bills (rent, utilities, subscriptions — auto-deducted)
    ├── Transactions (daily spending — groceries, dining, transport, etc.)
    ├── Investments (percentage-based allocations to investment categories)
    ├── Savings Goals (targeted saving toward specific goals)
    └── Remaining = implicit savings (what's left at month end)
```

**Key changes:**

1. **No more account balances.** The system doesn't track how much is in your checking vs savings. It only cares about money flow.
2. **Income is the starting point.** The user enters their monthly income once (or per paycheck). Everything else is a deduction from that income.
3. **Credit cards still exist as a concept** — but only as a tag/source on transactions, not as an account with a balance. When the user imports a credit card CSV, those transactions are categorized as spending. The credit card itself isn't tracked as a liability.
4. **CSV import remains** — but only for importing transaction data. The user can import their bank or credit card statement CSV to pull in transactions. The auto-column mapping and date detection from v1 carry forward.
5. **End-of-month math is simple:**
   - Total Income
   - Minus: All transactions (spending + bills + investment contributions + savings goal contributions)
   - Equals: Implicit savings (money that wasn't spent or allocated)
6. **Savings goals are tracked as a special transaction category.** When the user moves money toward a goal (e.g., "Vacation Fund"), it appears as a transaction in the "Savings Goals" category. This means all money movement is captured in the transaction stream.
7. **Investments are also tracked as transactions.** When the user contributes to investments, it's a transaction in the "Investments" category. The system doesn't track portfolio performance or returns — just contributions.

### 2.3 What Gets Removed from v1

- Multi-account management UI (account creation, editing, balance tracking)
- Transfer tracking between accounts (no longer relevant)
- Net worth snapshots based on account balances (replaced by income-based tracking)
- Account-specific views and filters (replaced by category-based views)

### 2.4 What Carries Forward from v1

- Transaction CRUD (create, read, update, delete)
- CSV import wizard with auto-column mapping and date detection
- Category and tag system
- Rules engine with AND/OR conditions (for auto-categorization on import)
- Firebase Firestore backend with real-time sync
- Google OAuth authentication
- Dark mode, responsive design, Radix UI components
- Recharts visualizations (expanded significantly in v2)
- Zod validation
- JSON and CSV export

---

## 3. Feature Pillar 1: Smart Transactions (Gemini-Powered)

### 3.1 Overview

Every transaction that enters the system — whether manually entered or CSV-imported — goes through an AI processing pipeline that cleans it up and categorizes it. The system learns from corrections and builds a per-user merchant memory.

### 3.2 Merchant Name Cleanup

**Problem:** Bank and credit card statements contain messy merchant names. Examples:
- `POS PURCHASE - TIMS #1234 TORONTO ON` → `Tim Hortons`
- `PAYPAL *NETFLIX.COM 866-579-7172` → `Netflix`
- `SQ *BLUE BARN COFFEE TORONTO` → `Blue Barn Coffee`
- `AMZN MKTP CA*RT4K2 AMAZON.CA` → `Amazon`
- `UBER *EATS PENDING TORONTO ON` → `Uber Eats`

**Solution:** When a transaction enters the system (via CSV import or manual entry with a raw description), the Gemini API receives the raw merchant string and returns a cleaned, human-readable merchant name.

**API Call Pattern:**
```
Input: Raw merchant description from bank statement
Context: List of previously cleaned merchants for this user (for consistency)
Output: Clean merchant name
```

**Merchant Memory Store (Firestore):**
```
Collection: merchantMappings
Document: {
  userId: string
  rawDescription: string (or pattern/regex)
  cleanedName: string
  category: string
  subcategory: string (optional)
  confidence: number (0-1, from AI)
  source: "ai" | "user_override"
  createdAt: timestamp
  lastUsed: timestamp
  useCount: number
}
```

The system checks the merchant memory store first before calling Gemini. If a match exists (exact or fuzzy), it uses the stored mapping. This reduces API calls and ensures consistency. If the user corrects a merchant name or category, the override is stored with `source: "user_override"` and takes priority over AI suggestions.

### 3.3 Auto-Categorization

**Category System:**

Categories are defined at the system level with sensible defaults, but the user can customize them. The recommended default categories for v2:

**Fixed / Bills:**
- Rent / Mortgage
- Utilities (Hydro, Gas, Water, Internet, Phone)
- Insurance (Auto, Home, Health, Life)
- Subscriptions (Netflix, Spotify, etc.)
- Loan Payments

**Spending (Variable):**
- Groceries
- Dining / Restaurants
- Transportation (Gas, Transit, Uber, Parking)
- Shopping (Clothing, Electronics, General Retail)
- Health & Fitness (Gym, Pharmacy, Medical)
- Entertainment (Movies, Events, Hobbies)
- Personal Care (Haircuts, Beauty)
- Education
- Gifts & Donations
- Home & Garden
- Travel
- Pets
- Miscellaneous

**Financial (Outflow that isn't spending):**
- Investments
- Savings Goals
- Transfers (between own accounts — informational only)

**Income:**
- Salary / Wages
- Freelance / Side Income
- Investment Returns
- Other Income

**How Auto-Categorization Works:**

1. Transaction enters the system
2. Check merchant memory store for an existing mapping → if found, apply stored category
3. If no mapping exists, send to Gemini with:
   - The cleaned merchant name
   - The user's category list
   - Recent transaction history (for context — e.g., "user frequently categorizes Tim Hortons as Dining")
   - The source of the transaction (which credit card or import source, since categories may vary by card type)
4. Gemini returns a category suggestion with confidence score
5. If confidence > 0.8, auto-apply and store the mapping
6. If confidence 0.5-0.8, apply but flag for user review
7. If confidence < 0.5, leave uncategorized and prompt user

### 3.4 Per-Account Category Context

Different credit cards or import sources may have different category patterns. For example:
- A Costco credit card → most transactions are likely "Groceries" or "Shopping"
- An Amazon credit card → most transactions are likely "Shopping"
- A transit-linked card → most transactions are "Transportation"

When the user imports from a specific source, the system can weight categories accordingly. This is stored as metadata on the import source:

```
Collection: importSources
Document: {
  userId: string
  sourceName: string (e.g., "TD Visa", "CIBC Checking")
  sourceType: "credit_card" | "debit" | "manual"
  categoryWeights: { [category]: number } (learned over time)
  defaultCategory: string (optional)
}
```

### 3.5 Batch Processing on CSV Import

When a CSV is imported, the entire batch goes through the AI pipeline:

1. Parse CSV → extract raw transactions
2. For each transaction, check merchant memory → apply known mappings
3. Collect unmapped transactions → batch send to Gemini (more efficient than one-by-one)
4. Apply rules engine (AND/OR conditions from v1 carry forward)
5. Present the user with a review screen showing:
   - Auto-categorized transactions (green — high confidence)
   - Suggested categorizations (yellow — medium confidence)
   - Uncategorized transactions (red — needs manual input)
6. User reviews, corrects, and confirms
7. All corrections are stored back in merchant memory for future imports

---

## 4. Feature Pillar 2: Spending Insights (Apple Fitness-Inspired)

### 4.1 Overview

The spending insights feature is the visual and analytical heart of v2. It takes direct inspiration from Apple's Fitness and Health apps, which have set the gold standard for making complex personal data feel motivating and explorable. The design philosophy is: **glanceable at the top level, infinitely drillable underneath.**

### 4.2 Apple Fitness / Health UI Patterns to Adopt

Apple uses several distinct visualization patterns across Fitness and Health. Here's how each maps to finance:

#### Pattern 1: Activity Rings
**What Apple does:** Three concentric rings (Move, Exercise, Stand) that fill from 0% to 100% as you hit daily goals. Colors are bold (red, green, blue). Completing a ring is deeply satisfying.

**Finance equivalent — Budget Rings:**
- **Spending Ring (Red/Orange):** Fills as you approach your monthly spending budget. At 100%, you've hit your limit. Past 100%, it overflows (visual warning). Goal: Stay under 100%.
- **Savings Ring (Green):** Fills as implicit savings accumulate (income minus all spending). Hitting 100% means you've saved your target amount for the month. Goal: Complete the ring.
- **Goals Ring (Blue):** Fills based on progress toward active savings goals. If you have 3 goals each at 50%, the ring is at 50%. Goal: Complete the ring.

These three rings appear on the dashboard as the primary visual element. They communicate the overall financial health at a glance — no numbers needed, just color and completion.

**Design notes:**
- Rings should animate on load (smooth fill from 0 to current)
- Tapping a ring opens the drill-down for that metric
- Below the rings: current numbers (e.g., "$2,340 / $3,000 spent", "$660 saved", "2 of 3 goals on track")
- Weekly summary shows 7 mini ring sets (one per day or one per week of the month)

#### Pattern 2: Trend Charts (Health App Style)
**What Apple does:** In the Health app, metrics like steps, heart rate, and sleep are shown as bar charts with time periods (Day, Week, Month, 6 Months, Year). The current period is highlighted. Averages are shown as horizontal lines. Tapping a bar shows the detail for that period.

**Finance equivalent — Spending Trend Charts:**
- **Monthly Spending Bar Chart:** Each bar is a month's total spending. Color-coded by whether you were under or over budget. Horizontal line shows the average. Time periods: 3M, 6M, 1Y, All.
- **Category Trend Lines:** For any given category (e.g., "Dining"), show a line chart of monthly spending over time. This reveals patterns like "dining spending has been creeping up over the last 4 months."
- **Income vs Spending Overlay:** Dual bar chart — income bar next to spending bar per month. The gap between them is your savings. Visual makes it immediately obvious if you're spending more than you earn.

**Design notes:**
- Use soft rounded bars (Apple style), not sharp rectangles
- Color: green for under budget, amber for close to budget, red for over
- Tapping any bar reveals the breakdown for that period
- Smooth transitions when switching time periods

#### Pattern 3: Summary Cards
**What Apple does:** The Health app dashboard shows a stack of summary cards — one per metric. Each card shows the current value, a mini sparkline, and a brief trend description ("Up 12% from last week").

**Finance equivalent — Insight Cards:**
- **"You've spent $2,340 this month"** — mini bar chart showing daily spending pattern, comparison to last month ("Down 8% from January")
- **"Dining is your top category at $480"** — mini donut chart of top 3 categories, with the leader highlighted
- **"Your savings rate is 22%"** — mini trend line showing savings rate over last 6 months
- **"3 bills upcoming this week"** — list of upcoming bill due dates with amounts
- **"Vacation Fund is 67% complete"** — progress bar for nearest goal

These cards are scrollable on the dashboard. The order can be personalized (or AI-determined based on what's most relevant right now).

#### Pattern 4: Drill-Down Detail View
**What Apple does:** Tapping any summary card in Health opens a full detail view with the complete time-series chart, min/max/average stats, and related data points. You can pinch to zoom on time ranges.

**Finance equivalent — Category / Merchant Drill-Down:**
- Tap "Dining" → see every dining transaction this month, a chart of dining spending over time, average per transaction, most frequented merchants, comparison to budget allocation
- Tap "Tim Hortons" → see all transactions at this merchant, total spent there this month/year, frequency pattern ("You visit ~4x per week"), trend over time
- Tap any month bar in a trend chart → see the full breakdown for that month with all categories expanded

#### Pattern 5: Weekly/Monthly Digest
**What Apple does:** Weekly summaries show your averages, highlights, and how you compared to the previous week. It's a moment of reflection.

**Finance equivalent — Monthly Spending Recap (generated by AI):**
- Total spent vs budget
- Top 3 categories (with % of total)
- Biggest single transaction
- Trend vs previous month (up/down %)
- Savings achieved
- Goal progress update
- One AI-generated insight or suggestion (e.g., "Your grocery spending increased 15% this month. Consider meal planning to reduce waste.")

This recap is generated automatically at month-end and presented as a card/modal the first time the user opens the app in the new month.

#### Pattern 6: Highlights / Anomaly Detection
**What Apple does:** Health highlights unusual patterns — "Your resting heart rate has been trending down over the last month" or "You walked significantly more this week."

**Finance equivalent — Spending Anomalies:**
- "You spent 40% more on dining this month than your 6-month average"
- "Your subscription costs increased by $15 this month (new subscription detected: Disney+)"
- "You haven't contributed to your Vacation Fund in 3 weeks"
- "Your grocery spending has been decreasing for 3 months straight — nice trend!"

These are surfaced as notification-style cards on the dashboard, powered by Gemini analyzing the transaction data against historical patterns.

### 4.3 Chart Library and Implementation

All visualizations will be built with **Recharts** (already in the stack) with custom styling to match the Apple aesthetic:

- **Ring Charts:** Custom SVG component (Recharts' `PieChart` with inner radius for donut, but likely custom SVG for the concentric ring effect with rounded end caps)
- **Bar Charts:** `BarChart` with `radius` prop for rounded bars, custom color logic per bar
- **Line Charts:** `LineChart` with `monotone` curve type for smooth lines, gradient fills
- **Sparklines:** Tiny inline `LineChart` or `AreaChart` inside summary cards
- **Donut Charts:** `PieChart` with `innerRadius` for category breakdowns

**Styling principles (Apple-inspired):**
- Muted backgrounds with bold data colors
- Generous whitespace
- SF Pro-style typography (use system font stack or Inter)
- Subtle shadows on cards, no harsh borders
- Animated transitions between states
- Haptic-like visual feedback (scale animations on tap)

---

## 5. Feature Pillar 3: Financial Planning (Onboarding + AI Budget Generation)

### 5.1 Overview

When a user first signs up (or resets their plan), they go through a comprehensive onboarding survey. This survey collects enough information for Gemini to generate a personalized monthly budget, investment allocation, and savings plan. The plan is not static — it evolves as the user's spending data accumulates and as they update their goals.

### 5.2 Onboarding Survey Design

The survey should feel like a guided conversation, not a form. Each section is a step with 2-3 questions maximum, large buttons, and progress indication. Think of how Wealthsimple or Betterment onboard users.

**Step 1: About You**
- Age (number input or age range selector)
- Location (province/state — affects tax considerations, cost of living context)
- Employment status (Full-time, Part-time, Self-employed, Student, Unemployed)
- Household size (Just me, Couple, Family with kids — affects budget allocations)

**Step 2: Your Income**
- Monthly take-home income (after taxes)
- Is this consistent or variable? (Salaried = consistent, Freelance = variable)
- Any additional income sources? (Side gig, investments, etc.)
- Total monthly income (calculated/confirmed)

**Step 3: Your Fixed Expenses**
- Rent / Mortgage payment
- Utilities estimate (or actual)
- Insurance payments
- Loan payments (student loans, car payment, etc.)
- Current subscriptions (optional — can add later)
- Total fixed expenses (calculated)

**Step 4: Your Financial Situation**
- Do you have existing savings? (Rough amount or range: None, <$1K, $1K-$10K, $10K-$50K, $50K+)
- Do you have existing debt? (Type and rough amount: credit card, student loan, car loan, mortgage)
- Do you currently invest? (Yes/No, if yes: roughly how much per month)
- Emergency fund status (None, Partial — 1-3 months, Full — 3-6 months, Robust — 6+ months)

**Step 5: Your Life Goals**
Present a visual grid of common life goals. User selects all that apply and then ranks them by priority:
- Build an emergency fund
- Pay off debt
- Save for a home down payment
- Save for a car
- Save for a vacation / travel
- Save for education / career development
- Save for a wedding
- Start / grow investments
- Retire early
- Build a business
- Other (custom goal)

For each selected goal, the user provides:
- Target amount (if applicable)
- Target date (if applicable)
- Priority (High / Medium / Low — or drag to reorder)

**Step 6: Your Spending Preferences**
- What matters most to you? (Rank: Saving aggressively, Living comfortably, Paying off debt, Growing investments, Balanced approach)
- Are there categories you refuse to cut? (e.g., "I won't reduce my dining budget")
- Risk tolerance for investments: Conservative, Moderate, Aggressive
- How hands-on do you want to be? (Set it and forget it, Review monthly, Actively manage weekly)

**Step 7: Review & Generate Plan**
- Summary of all inputs
- "Generate My Plan" button → Gemini processes everything and creates the plan

### 5.3 AI Budget Generation (Gemini)

After the survey, the system sends the full profile to Gemini with a carefully structured prompt:

**Prompt structure:**
```
Given this user profile:
- [All survey data]

And these widely accepted financial guidelines:
- 50/30/20 rule (needs/wants/savings) as a starting point
- Emergency fund of 3-6 months expenses before aggressive investing
- Debt avalanche or snowball method for debt repayment
- Age-based investment allocation (e.g., 100 minus age in equities)
- Canadian-specific: TFSA, RRSP contribution room considerations

Generate:
1. Monthly budget allocation by category
2. Recommended savings rate
3. Investment allocation percentages
4. Debt repayment plan (if applicable)
5. Timeline for each goal
6. Priority order for financial actions
```

**Gemini returns a structured JSON plan:**
```json
{
  "monthlyBudget": {
    "fixed": {
      "rent": 1500,
      "utilities": 200,
      "insurance": 150,
      "subscriptions": 50,
      "loanPayments": 300
    },
    "variable": {
      "groceries": 400,
      "dining": 150,
      "transportation": 200,
      "shopping": 100,
      "entertainment": 75,
      "personalCare": 50,
      "health": 50,
      "miscellaneous": 75
    },
    "financial": {
      "investments": 400,
      "emergencyFund": 200,
      "vacationGoal": 100,
      "homeDownPayment": 200
    }
  },
  "totalAllocated": 4200,
  "income": 4500,
  "buffer": 300,
  "savingsRate": 0.20,
  "investmentAllocation": {
    "equities": 0.70,
    "bonds": 0.20,
    "cash": 0.10
  },
  "debtStrategy": "avalanche",
  "goalTimelines": {
    "emergencyFund": "8 months",
    "vacation": "12 months",
    "homeDownPayment": "36 months"
  },
  "priorityActions": [
    "Build emergency fund to 3 months",
    "Maximize TFSA contributions",
    "Start RRSP contributions for tax benefit",
    "Increase investment rate by 2% every 6 months"
  ],
  "reasoning": "Based on your income of $4,500 and fixed expenses of $2,200..."
}
```

### 5.4 Plan Presentation and Adjustment

The generated plan is presented as a beautiful dashboard view:

- **Budget Allocation Sankey Diagram:** Income on the left flowing through categories to the right. Visual makes it clear where every dollar goes.
- **Category Budget Cards:** Each category shows its allocated amount with an edit button. User can adjust any amount — the system rebalances automatically (or warns if total exceeds income).
- **Goal Timeline View:** Each goal shown as a progress bar with estimated completion date.
- **Investment Pie Chart:** Simple breakdown of recommended allocation percentages.
- **"Why This Plan" Section:** AI explanation of the reasoning behind the allocations, referencing the user's goals and financial guidelines.

The user can accept the plan as-is, adjust individual categories, or ask Gemini to regenerate with different constraints (e.g., "I want to save more aggressively" or "I need more dining budget").

### 5.5 Plan Evolution

The plan isn't static. It evolves:

- **Monthly:** After each month's data, Gemini can suggest adjustments. "You consistently underspend on transportation. Consider reallocating $50 to your vacation fund."
- **On income change:** If the user updates their income, the plan recalculates proportionally.
- **On goal completion:** When a goal is reached, the freed-up allocation is suggested for redistribution.
- **On life change:** The user can retake parts of the survey (e.g., "I got a raise" or "I'm planning a wedding now") to regenerate the plan.

---

## 6. Feature Pillar 4: Goals & Savings

### 6.1 Overview

Goals are first-class citizens in v2. Every savings goal is tracked as a category within the transaction system, meaning contributions toward goals appear in the transaction stream alongside regular spending. This keeps the money model simple and unified.

### 6.2 Goal Types

**Save-Up Goals (Target Amount + Optional Deadline):**
- Example: "Vacation Fund — $3,000 by December 2026"
- Example: "Emergency Fund — $10,000 (no deadline)"
- Example: "New Laptop — $2,000 by June 2026"

Each goal has:
- Name
- Target amount
- Target date (optional)
- Monthly contribution amount (auto-calculated from AI plan, or user-set)
- Current progress (sum of all transactions in this goal's category)
- Color (for ring display)
- Icon (optional)

**Bill Budgets (Recurring Fixed Expenses):**
- These aren't traditional goals but are tracked similarly
- Example: "Rent — $1,500/month, due 1st of every month"
- Example: "Car Insurance — $150/month, due 15th"
- The system tracks whether each bill has been paid this month
- Upcoming bills surface in the dashboard and insights

### 6.3 Goal Transactions

When the user "contributes" to a goal, it's recorded as a transaction:
```
{
  amount: 200,
  category: "Savings Goals",
  subcategory: "Vacation Fund",
  type: "goal_contribution",
  date: "2026-02-15",
  note: "Monthly contribution",
  isAutoAllocated: true  // from the AI plan
}
```

This means the end-of-month summary naturally includes goal contributions in the spending breakdown. The user can see: "Of your $4,500 income, you spent $2,800 on living expenses, contributed $400 to investments, $300 to savings goals, and have $1,000 remaining (implicit savings)."

### 6.4 Goal UI — Fitness Ring Style

Each active goal gets its own ring on the Goals page:
- The ring fills based on `currentProgress / targetAmount`
- If a goal has a deadline, the ring also shows a pace indicator (are you on track?)
- Completing a goal triggers a celebration animation (confetti or similar)
- Multiple goals are shown as a stack of rings, sorted by closest to completion

**Goal Dashboard Layout:**
- Top: Stacked rings for all active goals (like Apple Watch's triple ring, but can be more)
- Middle: List of goals with progress bars, amounts, and dates
- Bottom: Completed goals history (celebration archive)

### 6.5 Auto-Allocation

From the AI-generated plan (Pillar 3), each goal has a recommended monthly contribution. At the start of each month (or when the user logs in), the system can prompt:

"Ready to allocate this month's savings? Your plan suggests:
- Vacation Fund: $100
- Emergency Fund: $200
- Home Down Payment: $200

[Allocate All] [Adjust] [Skip This Month]"

If the user clicks "Allocate All," three goal contribution transactions are created automatically.

---

## 7. Feature Pillar 5: AI Finance Coach

### 7.1 Overview

The AI Finance Coach is the proactive intelligence layer that ties everything together. Unlike a simple chatbot, it actively monitors the user's financial data and surfaces insights, warnings, and suggestions without being asked. It's the difference between a search engine (reactive) and a personal advisor (proactive).

This is inspired by Cleo's approach — where the AI doesn't wait for user questions but proactively surfaces helpful information — combined with Monarch's weekly recaps and Apple's Health highlights.

### 7.2 Proactive Alert Types

Alerts are generated by Gemini analyzing the user's transaction data, budget, and goals. They appear as in-app notification cards on the dashboard. Each alert has a severity level and an action.

**Overspending Alerts:**
- "You've spent 80% of your dining budget and it's only the 15th. At this pace, you'll exceed by $120."
- "Your shopping spending this month is 45% higher than your 6-month average."
- "You've made 3 purchases at [Merchant] this week totaling $85. This is unusual."

**Positive Reinforcement:**
- "Great month! You spent 12% less than your budget. Consider putting the extra toward your Vacation Fund."
- "You've contributed to your Emergency Fund for 4 consecutive months. You're 67% of the way there."
- "Your grocery spending decreased for the 3rd month in a row. Your meal planning is paying off."

**Goal Alerts:**
- "You haven't contributed to your Vacation Fund this month. Want to allocate now?"
- "At your current pace, you'll hit your Home Down Payment goal 3 months ahead of schedule!"
- "Your Emergency Fund goal is complete! Consider redirecting that $200/month to investments."

**Bill Reminders:**
- "Car insurance payment of $150 is due in 3 days."
- "Your rent payment hasn't been recorded yet and it's the 5th. Did you forget or is it pending?"

**Trend Insights:**
- "Your savings rate has improved from 15% to 22% over the last 4 months."
- "Your total spending has been creeping up by ~5% each month for the last 3 months."
- "You spent $340 on subscriptions this month. Here's a breakdown — are all of these still needed?"

### 7.3 Monthly Recap Generation

At the end of each month, Gemini generates a comprehensive recap:

**Prompt to Gemini:**
```
Given this user's financial data for [Month]:
- Income: $X
- All transactions grouped by category
- Budget allocations vs actual spending
- Goal contributions
- Previous month's data for comparison
- 6-month trend data

Generate a monthly financial recap that includes:
1. Executive summary (2-3 sentences)
2. Budget performance (over/under per category)
3. Top spending categories with amounts
4. Biggest transaction
5. Month-over-month trend (total spending, savings rate)
6. Goal progress update
7. One actionable suggestion for next month
8. An overall financial health score (1-100)
```

**The recap is presented as a scrollable card deck** (like Instagram Stories but for your finances):
- Card 1: "January 2026 Recap" — total income, total spent, total saved
- Card 2: Budget performance ring (were you over or under?)
- Card 3: Category breakdown donut chart
- Card 4: Trend comparison (this month vs last 3 months average)
- Card 5: Goal progress update
- Card 6: AI suggestion for next month
- Card 7: Financial health score with change indicator

### 7.4 AI Chat Assistant (Carried Forward from v1, Enhanced)

The existing chat assistant from v1 carries forward but with enhanced context:

- Full access to transaction history, budgets, goals, and plan
- Can answer questions like "How much have I spent on dining this year?"
- Can run what-if scenarios: "What if I reduce dining by $100/month? How does that affect my vacation goal?"
- Can explain budget decisions: "Why did you recommend $400 for groceries?"
- Can help with rebalancing: "I got a $500 bonus. Where should I put it?"
- Personality: Helpful, encouraging, direct. Not preachy. Uses numbers and data to support suggestions.

### 7.5 Future: Service Recommendations (Phase 2)

After the core v2 features are stable, the AI Coach can expand to recommend:
- Credit cards that match spending patterns (e.g., "You spend $400/month on groceries — the [Card] gives 5% cashback on groceries")
- High-interest savings accounts for goal funds
- Investment platforms based on risk tolerance
- Subscription alternatives (e.g., "You're paying $15.99 for Netflix and $12.99 for Crave — consider bundling")

This feature requires external data sources and potentially affiliate integrations — marked as Phase 2.

---

## 8. Data Model (Firestore Collections)

### 8.1 Updated Collections for v2

```
users/
  {userId}/
    profile: {
      name, email, avatar,
      createdAt, lastActive,
      onboardingCompleted: boolean,
      currency: "CAD" | "USD" | etc.
    }

    surveyData: {
      age, location, employmentStatus, householdSize,
      monthlyIncome, incomeType,
      existingSavings, existingDebt,
      investmentExperience, riskTolerance,
      spendingPreferences, handsOnLevel,
      completedAt, version
    }

    financialPlan: {
      monthlyBudget: { [category]: amount },
      investmentAllocation: { [type]: percentage },
      savingsRate: number,
      debtStrategy: string,
      goalTimelines: { [goalId]: string },
      priorityActions: string[],
      generatedAt, version,
      aiReasoning: string
    }

    monthlyIncome/
      {yearMonth}: {
        amount, sources: [],
        updatedAt
      }

    transactions/
      {transactionId}: {
        amount, date, type,
        rawDescription, cleanedMerchant,
        category, subcategory,
        tags: [],
        source: "manual" | "csv_import",
        importSource: string (optional — e.g., "TD Visa"),
        isRecurring: boolean,
        recurringId: string (optional),
        goalId: string (optional — for goal contributions),
        isInvestment: boolean,
        note: string,
        createdAt, updatedAt
      }

    merchantMappings/
      {mappingId}: {
        rawPattern, cleanedName,
        category, subcategory,
        confidence, source,
        useCount, lastUsed,
        createdAt
      }

    goals/
      {goalId}: {
        name, targetAmount, targetDate,
        monthlyContribution,
        currentProgress, color, icon,
        status: "active" | "completed" | "paused",
        completedAt,
        createdAt
      }

    bills/
      {billId}: {
        name, amount, dueDay,
        frequency: "monthly" | "quarterly" | "annual",
        category, isAutoPay,
        lastPaidDate,
        createdAt
      }

    categories/
      {categoryId}: {
        name, type: "fixed" | "variable" | "financial" | "income",
        icon, color, order,
        budgetAmount,
        isDefault: boolean,
        createdAt
      }

    rules/
      {ruleId}: {
        name, conditions: [],
        conditionLogic: "AND" | "OR",
        actions: [],
        isActive: boolean,
        createdAt
      }

    insights/
      {insightId}: {
        type: "alert" | "positive" | "goal" | "bill" | "trend",
        severity: "info" | "warning" | "critical" | "celebration",
        title, message,
        actionType: string (optional),
        actionPayload: object (optional),
        isRead: boolean,
        isDismissed: boolean,
        generatedAt,
        expiresAt
      }

    monthlyRecaps/
      {yearMonth}: {
        summary, budgetPerformance,
        categoryBreakdown, topCategories,
        biggestTransaction, trend,
        goalProgress, suggestion,
        healthScore,
        generatedAt
      }

    importSources/
      {sourceId}: {
        name, type, categoryWeights,
        defaultCategory, transactionCount,
        lastImportAt, createdAt
      }
```

---

## 9. UI Structure (Pages / Routes)

### 9.1 Updated Page List

```
/                       → Dashboard (rings, insight cards, quick stats)
/onboarding             → Survey flow (multi-step)
/onboarding/plan        → Generated plan review & adjustment
/transactions           → Transaction list with filters, search, bulk actions
/transactions/[id]      → Transaction detail / edit
/transactions/import    → CSV import wizard
/budget                 → Monthly budget view (plan vs actual per category)
/budget/edit            → Adjust budget allocations
/insights               → Spending insights (Apple Fitness-style charts & trends)
/insights/[category]    → Category drill-down
/insights/[merchant]    → Merchant drill-down
/goals                  → Goals dashboard (rings, progress, list)
/goals/[id]             → Goal detail (history, projections)
/goals/new              → Create new goal
/bills                  → Bill tracking and upcoming payments
/recap                  → Monthly recap (current or historical)
/recap/[yearMonth]      → Specific month's recap
/coach                  → AI chat assistant
/settings               → App settings
/settings/categories    → Category management
/settings/rules         → Rules engine
/settings/import-sources → Manage import sources
/settings/profile       → Profile and survey data
/export                 → JSON / CSV export
```

### 9.2 Navigation Structure

**Primary Nav (Sidebar or Bottom Tab):**
1. Dashboard (home)
2. Transactions
3. Insights
4. Goals
5. Coach (AI)

**Secondary Nav (accessible from settings or contextual):**
- Budget, Bills, Recap, Categories, Rules, Import Sources, Export

---

## 10. Technical Architecture Summary

```
┌─────────────────────────────────────────────────┐
│                    UI Layer                       │
│  Next.js 16 App Router + React 19 + Tailwind 4  │
│  Radix UI Primitives + Recharts + Custom Rings   │
│  Pages: Dashboard, Transactions, Insights,       │
│         Goals, Budget, Coach, Onboarding, Recap  │
└───────────────────┬─────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────┐
│                 Logic Layer                       │
│  Custom React Hooks (15+)                        │
│  Services: transaction, budget, goal, insight,   │
│            plan, merchant, import, recap          │
│  Rules Engine (AND/OR) — carried from v1         │
│  CSV Parser/Validator — carried from v1          │
│  Budget Calculator (plan vs actual)              │
│  Ring/Progress Calculators                       │
└───────────────────┬─────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────┐
│                  Data Layer                       │
│  Firebase Firestore (12+ collections)            │
│  Firebase Google OAuth                           │
│  Real-time sync via Firestore listeners          │
│  JSON + CSV Export                               │
└───────────────────┬─────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────┐
│                  AI Layer                         │
│  Gemini 1.5 Flash                                │
│  Capabilities:                                   │
│    - Merchant name cleanup                       │
│    - Auto-categorization                         │
│    - Budget/plan generation from survey          │
│    - Monthly recap generation                    │
│    - Proactive insight/alert generation          │
│    - Chat assistant with full financial context  │
│    - Investment allocation recommendations       │
│    - What-if scenario analysis                   │
└─────────────────────────────────────────────────┘
```

---

## 11. Implementation Priority (Suggested)

### Phase 1: Foundation (Weeks 1-3)
1. New core money model (income-based, remove multi-account)
2. Updated transaction system with category changes
3. Merchant memory store + Gemini cleanup integration
4. Auto-categorization pipeline
5. Updated dashboard with basic stats

### Phase 2: Intelligence (Weeks 4-6)
6. Onboarding survey UI
7. Gemini budget/plan generation
8. Budget view (plan vs actual)
9. Monthly recap generation
10. Basic insight cards on dashboard

### Phase 3: Visualization (Weeks 7-9)
11. Apple Fitness-style rings (spending, savings, goals)
12. Trend charts and drill-downs
13. Category and merchant detail pages
14. Summary cards with sparklines

### Phase 4: Goals & Coaching (Weeks 10-12)
15. Goals system (create, track, contribute)
16. Bill tracking
17. Goal rings and progress visualization
18. AI proactive alerts
19. Enhanced chat assistant with plan context

### Phase 5: Polish (Weeks 13-14)
20. Recap card deck UI
21. Anomaly detection
22. Auto-allocation prompts
23. Export updates
24. Performance optimization and testing

---

## 12. Open Questions for Future Planning

1. **Mobile app:** Is this web-only or will there be a React Native / PWA mobile experience?
2. **Notifications:** In-app only (confirmed), but could push notifications be added later via service workers (PWA)?
3. **Multi-currency:** v1 supported 6 currencies. Does v2 need this, or is it CAD-focused?
4. **Shared households:** Should v2 support shared budgets with a partner (like Monarch and Honeydue)?
5. **Bank connection:** Instead of CSV import, should we explore Plaid integration for automatic transaction sync?
6. **Offline support:** Should the app work offline with sync when reconnected?
7. **Data migration:** How do we handle existing v1 users who have multi-account data?

---

*This document serves as the complete product vision for Simple Finance v2. It should be used as the reference for all future development conversations, technical planning, and feature prioritization.*
