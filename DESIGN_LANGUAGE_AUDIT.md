# Design Language Audit

## Scope

This audit treats the refreshed overview page, the activity page, and the incoming review flow as the current visual ground truth for the dashboard.

Reviewed areas:

- `src/app/(dashboard)/page.tsx`
- `src/components/overview/*`
- `src/app/(dashboard)/transactions/page.tsx`
- `src/components/transactions/*`
- `src/components/incoming/*`
- `src/app/(dashboard)/budget/page.tsx`
- `src/app/(dashboard)/reports/page.tsx`
- `src/app/(dashboard)/tags/page.tsx`
- `src/app/(dashboard)/settings/*`
- `src/app/design-system.css`
- `src/components/ui/*`
- `src/components/shared/*`

Note: a full browser pass on the dashboard routes was blocked by auth-gated pages, so the audit is based on the route/component source rather than live screenshots.

## Current State

The project is physically centralized under `src/components`, but the design language is not yet centralized as reusable contracts.

Two visual systems currently coexist:

1. The older "maybe"-style system:
   - global tokens in `src/app/design-system.css`
   - generic primitives in `src/components/ui`
   - app-level helpers like `src/components/shared/PageHeader.tsx`
   - pages such as budget, reports, tags, settings, and rules still use this path

2. The newer dashboard system:
   - `dashboard-surface`
   - `dashboard-surface-soft`
   - `dashboard-pill`
   - `dashboard-pill-subtle`
   - `dashboard-eyebrow`
   - glassy rounded surfaces, pill controls, compact uppercase labels, soft borders, and dense table/list layouts

The newer system already appears in:

- overview widgets
- transactions activity
- incoming review

That means the repo already has a visual direction. The issue is that the direction mostly lives in feature-local class strings instead of shared components.

## What Is Working Well

- The token foundation is already present in `src/app/globals.css` and `src/app/design-system.css`.
- The new overview/activity language is much more cohesive than the older pages.
- `src/components/ui` gives you a base primitive layer that can be extended instead of rebuilt.
- The incoming review flow proves the newer language can scale beyond the overview page.

## Main Gaps

### 1. The new design language is utility-based, not component-based

The overview and activity pages repeat the same shell styles directly in feature components instead of calling shared primitives.

Examples:

- `src/components/transactions/TransactionsOverviewCard.tsx`
- `src/components/overview/IncomingReviewBanner.tsx`
- `src/components/overview/CategoryBreakdown.tsx`
- `src/components/overview/MerchantAnalytics.tsx`
- `src/components/overview/RecurringCalendar.tsx`

These all re-declare the same rounded glass surface, border, shadow, spacing, and muted text conventions.

### 2. Low-level primitives do not match the newer dashboard language

The reusable primitives still encode the older system:

- `src/components/ui/card.tsx`
- `src/components/ui/button.tsx`
- `src/components/ui/select.tsx`
- `src/components/shared/PageHeader.tsx`

As a result, the newer pages keep overriding those primitives with long custom class strings instead of relying on variants.

### 3. Semantic tokens are still missing

The newer pages repeatedly hardcode values such as:

- `#9ca3af`
- `#bef264`
- `bg-white/[0.03]`
- `border-white/[0.06]`
- `shadow-[0_6px_24px_rgba(0,0,0,0.5)]`

That makes the visual language consistent by repetition, not by shared naming.

### 4. Motion and micro-interaction styles are duplicated

Several components define their own local keyframes with inline `<style>` blocks:

- `src/components/overview/CategoryBreakdown.tsx`
- `src/components/overview/MerchantAnalytics.tsx`
- `src/components/overview/RecurringCalendar.tsx`
- `src/components/transactions/TransactionsExpandableTable.tsx`
- `src/components/overview/IncomingReviewBanner.tsx`

The animations are visually aligned, but implementation is fragmented.

### 5. Header and toolbar patterns are duplicated

Header/action structures are implemented separately in:

- overview page header
- `src/components/incoming/IncomingReviewPageHeader.tsx`
- `src/components/shared/PageHeader.tsx`
- transactions page tab header
- rules page header

Toolbar patterns are also split:

- `src/components/transactions/TransactionsToolbar.tsx`
- `src/components/incoming/IncomingReviewToolbar.tsx`

### 6. Table/list shells are duplicated

Transactions and incoming review share similar table conventions but do not share a shell:

- dense uppercase headers
- subtle row striping
- hover state
- expandable rows
- selection affordances
- empty and loading treatments

### 7. There is already stale dashboard UI

`src/components/dashboard/*` appears unused. That folder looks like an older dashboard attempt and should not become the future source of truth.

## Ground Truth To Keep

Use these areas as the basis for the next design-system pass:

- overview page layout and widgets
- transactions overview card and expandable transaction table
- incoming review summary, toolbar, and workspace shells

The recurring tab is visually close, but it is still a hybrid. It should be brought into the same shared surface system rather than treated as a separate pattern.

## Recommended Component Boundary

Do not move every feature component into one mega folder. You already have `src/components` as a top-level container.

Instead:

- keep domain widgets in feature folders such as `overview`, `transactions`, `incoming`, `budget`, `settings`
- introduce a shared dashboard design-system layer for reusable visual patterns

Recommended folder:

```text
src/components/design-system/
  DashboardPageHeader.tsx
  DashboardSurface.tsx
  DashboardSurfaceSection.tsx
  DashboardToolbar.tsx
  DashboardSegmentedControl.tsx
  DashboardMetricCard.tsx
  DashboardStatStrip.tsx
  DashboardEmptyState.tsx
  DashboardTable.tsx
  DashboardTableRow.tsx
  DashboardStatusBadge.tsx
```

Suggested ownership split:

- `src/components/ui`: low-level Radix and primitive controls
- `src/components/design-system`: app-specific dashboard language
- `src/components/<feature>`: domain widgets built from the design-system layer

## Recommended Primitive Set

### Tokens

Add semantic names for the newer dashboard system:

- `--dashboard-surface-bg`
- `--dashboard-surface-border`
- `--dashboard-surface-shadow`
- `--dashboard-muted-text`
- `--dashboard-strong-text`
- `--dashboard-positive`
- `--dashboard-negative`
- `--dashboard-pill-bg`
- `--dashboard-pill-border`
- `--dashboard-row-hover`

### Components or variants

Create or extend:

- `Button` variants for dashboard pill actions
- `SelectTrigger` and `SelectContent` variants for dashboard controls
- `Card` variants for dashboard surface, dashboard inset, dashboard metric
- `Badge` variants for neutral, positive, warning, critical states
- `PageHeader` split into a generic version and a dashboard-specific version

### Shared patterns

Centralize:

- row reveal animation
- expand/collapse animation
- glass tooltip style
- empty-state surface treatment
- section eyebrow label
- metric strip layout

## Refactor Targets

### Priority 0: Foundation

1. Extend `Button`, `Card`, `Badge`, and `Select` with dashboard variants.
2. Create `DashboardPageHeader`, `DashboardSurface`, and `DashboardToolbar`.
3. Move repeated dashboard motion and tooltip styles into `src/app/design-system.css`.
4. Add semantic dashboard tokens so feature code stops hardcoding repeated color and border values.

### Priority 1: Consolidate the current ground truth

Refactor these first so the source-of-truth pages stop duplicating themselves:

- `src/app/(dashboard)/page.tsx`
- `src/components/transactions/TransactionsOverviewCard.tsx`
- `src/components/incoming/IncomingReviewPageHeader.tsx`
- `src/components/incoming/IncomingReviewToolbar.tsx`
- `src/components/overview/CategoryBreakdown.tsx`
- `src/components/overview/MerchantAnalytics.tsx`
- `src/components/overview/RecurringCalendar.tsx`
- `src/components/overview/IncomingReviewBanner.tsx`
- `src/components/transactions/TransactionsExpandableTable.tsx`
- `src/components/transactions/RecurringTransactionsTab.tsx`

### Priority 2: Migrate older pages onto the new language

These pages still read as the older system and should adopt the new dashboard primitives next:

- `src/app/(dashboard)/budget/page.tsx`
- `src/app/(dashboard)/budget/edit/page.tsx`
- `src/app/(dashboard)/reports/page.tsx`
- `src/app/(dashboard)/tags/page.tsx`
- `src/app/(dashboard)/settings/categories/page.tsx`
- `src/app/(dashboard)/settings/page.tsx`
- `src/app/(dashboard)/settings/rules/page.tsx`
- `src/app/(dashboard)/transactions/new/page.tsx`

## Page-Level Refactor Notes

### Overview

- Replace the hand-built page header with a shared dashboard header primitive.
- Wrap widgets with a shared dashboard surface component instead of repeating shell classes.
- Move local widget animations into shared utilities.

### Activity

- `TransactionsOverviewCard` should become a reusable dashboard summary shell rather than a one-off card.
- Search, filters, tabs, and table should share a toolbar and table system with incoming review.
- The recurring tab should stop mixing older `Card` variants with newer glass styling.

### Incoming Review

- This is the strongest example after overview/activity.
- Promote its toolbar, summary row, and table shell into shared dashboard components instead of keeping them under `incoming`.

### Reports, Budget, Tags, Settings, Rules

- These still use the older header/card language.
- Migrate them only after the shared dashboard primitives exist; otherwise the refactor will create another layer of duplicated custom classes.

## Recommended Migration Order

1. Build dashboard variants and shared shells.
2. Refactor overview, transactions, recurring, and incoming review onto those shells.
3. Remove repeated inline animation/style blocks.
4. Migrate older dashboard pages one by one.
5. Delete or archive unused legacy dashboard components in `src/components/dashboard`.

## Bottom Line

The project is already close to having a usable design system, but the reusable part is currently at the wrong layer.

Right now, the visual language lives inside feature components.

The next step is not "move more things into `components/`". The next step is:

- keep `overview`, `transactions`, and `incoming` as the visual reference
- extract their shared surface, header, toolbar, table, badge, and motion patterns into `src/components/design-system`
- then migrate older pages to those shared contracts

That will give you a real design language instead of a collection of similar-looking pages.
