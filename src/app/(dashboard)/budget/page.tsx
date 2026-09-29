"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, BadgeCheck, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { MonthSelector } from "@/components/budget/MonthSelector";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBudgetCoach } from "@/lib/hooks/useBudgetCoach";
import type {
  BudgetCutGoal,
  BudgetFrameworkBucket,
  BudgetPlan,
} from "@/lib/types/budget";
import type { BudgetRole } from "@/lib/types/category";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";

type BudgetCoachTab = "assessment" | "plan" | "cuts" | "framework";

const TABS: Array<{ id: BudgetCoachTab; label: string }> = [
  { id: "assessment", label: "Assessment" },
  { id: "plan", label: "Plan" },
  { id: "cuts", label: "Cuts" },
  { id: "framework", label: "Framework" },
];

const ROLE_LABELS: Record<BudgetRole, string> = {
  need: "Need",
  want: "Want",
  saving: "Saving",
  income: "Income",
  ignore: "Ignore",
};

const ROLE_TEXT_CLASS: Record<BudgetRole, string> = {
  need: "text-white/60",
  want: "text-amber-200/80",
  saving: "text-emerald-200/80",
  income: "text-green-200/80",
  ignore: "text-white/40",
};

type Tone = "default" | "positive" | "warning" | "negative";

const TONE_CLASS: Record<Tone, string> = {
  default: "text-white",
  positive: "dashboard-text-positive",
  warning: "dashboard-text-warning",
  negative: "dashboard-text-negative",
};

function money(amount: number, compact = false): string {
  return formatMoney(amount, "USD", { compact });
}

function signedMoney(amount: number): string {
  return formatMoney(amount, "USD", { showSign: true });
}

function percent(value: number): string {
  return `${Math.round(value)}%`;
}

// ---------------------------------------------------------------------------
// Flat layout primitives: sections separated by dividers, no nested cards.
// ---------------------------------------------------------------------------

function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-white/[0.08] pt-5", className)}>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {description ? (
            <p className="mt-1 text-xs leading-5 dashboard-text-muted">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

interface StatItem {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}

function StatRow({ items }: { items: StatItem[] }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-y-5 sm:divide-x sm:divide-white/[0.08]",
        items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"
      )}
    >
      {items.map((item, index) => (
        <div key={item.label} className={cn("min-w-0", index > 0 && "sm:pl-5", "pr-5")}>
          <dt className="text-xs dashboard-text-muted">{item.label}</dt>
          <dd
            className={cn(
              "dashboard-metric-value mt-1 truncate text-2xl leading-none",
              TONE_CLASS[item.tone ?? "default"]
            )}
          >
            {item.value}
          </dd>
          {item.hint ? <p className="mt-1 truncate text-xs text-white/40">{item.hint}</p> : null}
        </div>
      ))}
    </dl>
  );
}

function RoleLabel({ role }: { role: BudgetRole }) {
  return <span className={cn("text-xs", ROLE_TEXT_CLASS[role])}>{ROLE_LABELS[role]}</span>;
}

function CategoryName({ color, name }: { color: string; name: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate font-medium text-white">{name}</span>
    </div>
  );
}

function RatioBar({
  color = "rgba(255,255,255,0.85)",
  max,
  value,
}: {
  color?: string;
  max: number;
  value: number;
}) {
  const width = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;

  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${width}%`, background: color }}
      />
    </div>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;

  return (
    <ul className="grid gap-1.5">
      {warnings.map((warning) => (
        <li key={warning} className="flex items-start gap-2 text-xs leading-5 text-amber-200/90">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{warning}</span>
        </li>
      ))}
    </ul>
  );
}

const TABLE_HEAD = "dashboard-table-head border-b border-white/[0.08]";
const TABLE_ROW = "border-b border-white/[0.06] last:border-0";

function TabBar({
  activeTab,
  onChange,
}: {
  activeTab: BudgetCoachTab;
  onChange: (tab: BudgetCoachTab) => void;
}) {
  return (
    <div className="flex gap-6 overflow-x-auto border-b border-white/[0.08]" role="tablist">
      {TABS.map((tab) => {
        const active = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            aria-selected={active}
            role="tab"
            data-tour-tab={tab.id}
            className={cn(
              "-mb-px shrink-0 border-b-2 pb-2.5 text-sm font-medium transition-colors",
              active
                ? "border-white text-white"
                : "border-transparent text-white/50 hover:text-white/80"
            )}
            onClick={() => onChange(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Assessment
// ---------------------------------------------------------------------------

function AssessmentTab({ plan }: { plan: BudgetPlan }) {
  const { assessment } = plan;
  const maxActual = Math.max(
    1,
    ...assessment.categoryTargets.map((target) =>
      Math.max(target.currentMonthActual, target.recommendedAmount)
    )
  );
  const verdict =
    assessment.verdict === "healthy"
      ? { label: "On track", tone: "positive" as const }
      : assessment.verdict === "watch"
        ? { label: "Watch closely", tone: "warning" as const }
        : { label: "Over target", tone: "negative" as const };
  const spikes = assessment.outliers.length;

  return (
    <div className="grid gap-8" data-tour="budget-assessment">
      <div className="grid gap-6">
        <div>
          <h2 className={cn("dashboard-display text-4xl leading-none", TONE_CLASS[verdict.tone])}>
            {verdict.label}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/72">{assessment.summary}</p>
          <p className="mt-2 text-xs text-white/40">
            Based on {assessment.sourceWindow.startMonthKey} to {assessment.sourceWindow.endMonthKey}
            {spikes > 0 ? ` · ${spikes} one-off spike${spikes === 1 ? "" : "s"} set aside` : ""}
          </p>
        </div>

        <StatRow
          items={[
            { label: "Monthly income", value: money(assessment.income, true) },
            {
              label: "Typical spend",
              value: money(assessment.adjustedMonthlySpend, true),
              hint:
                assessment.monthlyGap > 0
                  ? `${money(assessment.monthlyGap, true)} over income`
                  : "Within income",
              tone: assessment.monthlyGap > 0 ? "negative" : "default",
            },
            { label: "Recommended plan", value: money(assessment.totalRecommendedBudget, true) },
            {
              label: "Could save",
              value: `${money(assessment.potentialMonthlySavings, true)}/mo`,
              hint: `${money(assessment.potentialMonthlySavings * 12, true)} a year`,
              tone: "positive",
            },
          ]}
        />

        <Warnings warnings={assessment.warnings} />
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Section title="Budget vs actual" description="This month so far against the recommended target.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className={TABLE_HEAD}>
                <tr>
                  <th className="py-2 pr-3">Category</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2 text-right">Actual</th>
                  <th className="px-3 py-2 text-right">Target</th>
                  <th className="w-40 py-2 pl-3">Pacing</th>
                </tr>
              </thead>
              <tbody>
                {assessment.categoryTargets.map((target) => (
                  <tr key={target.categoryId} className={TABLE_ROW}>
                    <td className="py-2.5 pr-3">
                      <CategoryName color={target.categoryColor} name={target.categoryName} />
                    </td>
                    <td className="px-3 py-2.5">
                      <RoleLabel role={target.budgetRole} />
                    </td>
                    <td className="px-3 py-2.5 text-right dashboard-money text-white/70">
                      {money(target.currentMonthActual)}
                    </td>
                    <td className="px-3 py-2.5 text-right dashboard-money text-white">
                      {money(target.recommendedAmount)}
                    </td>
                    <td className="py-2.5 pl-3">
                      <RatioBar
                        color={
                          target.currentMonthActual > target.recommendedAmount
                            ? "var(--dashboard-negative)"
                            : undefined
                        }
                        max={maxActual}
                        value={target.currentMonthActual}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Biggest opportunities" description="Monthly savings if you hit the target.">
          {assessment.topDrivers.length === 0 ? (
            <p className="text-sm leading-6 dashboard-text-muted">
              No major overspend drivers found in the baseline window.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {assessment.topDrivers.map((driver) => (
                <li key={driver.categoryId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-white">{driver.categoryName}</p>
                    <p className="text-xs text-white/40">Target {money(driver.recommendedAmount)}</p>
                  </div>
                  <p className="dashboard-money text-sm dashboard-text-positive">
                    {money(driver.monthlyOpportunity)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plan
// ---------------------------------------------------------------------------

function buildEditedPlan(
  plan: BudgetPlan,
  draftTargets: Record<string, number>
): BudgetPlan {
  const categoryTargets = plan.categoryTargets.map((target) => {
    const nextAmount = Math.max(
      0,
      Math.round((draftTargets[target.categoryId] ?? target.recommendedAmount / 100) * 100)
    );

    return {
      ...target,
      recommendedAmount: nextAmount,
      monthlyChange: nextAmount - target.baselineAverage,
    };
  });
  const targetMap = new Map(
    categoryTargets.map((target) => [target.categoryId, target.recommendedAmount])
  );
  const cutGoals = plan.cutGoals
    .map((goal) => {
      const targetAmount = targetMap.get(goal.categoryId) ?? goal.targetAmount;
      const monthlySavings = Math.max(0, goal.currentAverage - targetAmount);

      return {
        ...goal,
        targetAmount,
        monthlySavings,
        annualSavings: monthlySavings * 12,
      };
    })
    .filter((goal) => goal.monthlySavings > 0);
  const totalRecommendedBudget = categoryTargets.reduce(
    (sum, target) => sum + target.recommendedAmount,
    0
  );
  const potentialMonthlySavings = cutGoals.reduce(
    (sum, goal) => sum + goal.monthlySavings,
    0
  );

  return {
    ...plan,
    source: "manual",
    categoryTargets,
    cutGoals,
    assessment: {
      ...plan.assessment,
      totalRecommendedBudget,
      potentialMonthlySavings,
      categoryTargets,
    },
  };
}

function buildDraftTargetMap(plan: BudgetPlan): Record<string, number> {
  return Object.fromEntries(
    plan.categoryTargets.map((target) => [
      target.categoryId,
      target.recommendedAmount / 100,
    ])
  );
}

function PlanTab({
  hasSavedPlan,
  onSave,
  plan,
  saving,
}: {
  hasSavedPlan: boolean;
  onSave: (planOverride?: BudgetPlan) => Promise<BudgetPlan>;
  plan: BudgetPlan;
  saving: boolean;
}) {
  const [draftTargets, setDraftTargets] = useState<Record<string, number>>(() =>
    buildDraftTargetMap(plan)
  );

  const editedPlan = useMemo(
    () => buildEditedPlan(plan, draftTargets),
    [draftTargets, plan]
  );
  const total = editedPlan.categoryTargets.reduce(
    (sum, target) => sum + target.recommendedAmount,
    0
  );
  const baselineTotal = plan.categoryTargets.reduce(
    (sum, target) => sum + target.baselineAverage,
    0
  );
  const hasChanges = editedPlan.categoryTargets.some(
    (target) =>
      target.recommendedAmount !==
      plan.categoryTargets.find((item) => item.categoryId === target.categoryId)
        ?.recommendedAmount
  );

  return (
    <div className="grid gap-8">
      <StatRow
        items={[
          {
            label: "Status",
            value: hasSavedPlan ? "Saved" : "Draft",
            tone: hasSavedPlan ? "positive" : "warning",
          },
          { label: "Monthly total", value: money(total, true) },
          {
            label: "Vs. your baseline",
            value: signedMoney(total - baselineTotal),
            hint: "Positive means above baseline",
          },
        ]}
      />

      <Section
        title="Monthly targets"
        description="Edit any target to save a plan for this month. Your category defaults stay unchanged."
        action={
          <Button onClick={() => onSave(editedPlan)} disabled={saving || (!hasChanges && hasSavedPlan)}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : hasSavedPlan ? "Update Plan" : "Accept Plan"}
          </Button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className={TABLE_HEAD}>
              <tr>
                <th className="py-2 pr-3">Category</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2 text-right">Baseline</th>
                <th className="px-3 py-2 text-right">Target</th>
                <th className="py-2 pl-3">Why</th>
              </tr>
            </thead>
            <tbody>
              {plan.categoryTargets.map((target) => (
                <tr key={target.categoryId} className={TABLE_ROW}>
                  <td className="py-2.5 pr-3">
                    <CategoryName color={target.categoryColor} name={target.categoryName} />
                  </td>
                  <td className="px-3 py-2.5">
                    <RoleLabel role={target.budgetRole} />
                  </td>
                  <td
                    className="px-3 py-2.5 text-right dashboard-money text-white/60"
                    title={`Adjusted for spikes: ${money(target.adjustedAverage)}`}
                  >
                    {money(target.baselineAverage)}
                  </td>
                  <td className="px-3 py-2.5">
                    <Input
                      aria-label={`${target.categoryName} target`}
                      className="ml-auto h-8 w-28 text-right dashboard-money"
                      min={0}
                      onChange={(event) =>
                        setDraftTargets((current) => ({
                          ...current,
                          [target.categoryId]: Math.max(0, Number(event.target.value || 0)),
                        }))
                      }
                      step="1"
                      type="number"
                      value={draftTargets[target.categoryId] ?? target.recommendedAmount / 100}
                    />
                  </td>
                  <td className="max-w-[24rem] py-2.5 pl-3 text-xs leading-5 text-white/50">
                    {target.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cuts
// ---------------------------------------------------------------------------

const CUT_STATUSES: Array<{ value: BudgetCutGoal["status"]; label: string }> = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
  { value: "skipped", label: "Skip" },
];

function CutGoalRow({
  goal,
  onStatusChange,
}: {
  goal: BudgetCutGoal;
  onStatusChange: (goalId: string, status: BudgetCutGoal["status"]) => Promise<void>;
}) {
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <CategoryName color={goal.categoryColor} name={goal.categoryName} />
          <p className="shrink-0 dashboard-money text-sm dashboard-text-positive">
            {money(goal.monthlySavings)}/mo
          </p>
        </div>
        <p className="mt-1 text-xs leading-5 text-white/50">
          {money(goal.currentAverage)} → {money(goal.targetAmount)} · {goal.rationale}
        </p>
      </div>
      <div className="flex gap-1" role="group" aria-label={`${goal.categoryName} status`}>
        {CUT_STATUSES.map((status) => (
          <button
            key={status.value}
            aria-pressed={goal.status === status.value}
            className={cn(
              "rounded-md px-2 py-1 text-xs transition-colors",
              goal.status === status.value
                ? "bg-white text-[#10100f]"
                : "text-white/50 hover:bg-white/[0.06] hover:text-white"
            )}
            onClick={() => onStatusChange(goal.id, status.value)}
            type="button"
          >
            {status.label}
          </button>
        ))}
      </div>
    </li>
  );
}

function CutsTab({
  hasSavedPlan,
  onStatusChange,
  plan,
}: {
  hasSavedPlan: boolean;
  onStatusChange: (goalId: string, status: BudgetCutGoal["status"]) => Promise<void>;
  plan: BudgetPlan;
}) {
  const totalSavings = plan.cutGoals.reduce((sum, goal) => sum + goal.monthlySavings, 0);
  const doneCount = plan.cutGoals.filter((goal) => goal.status === "done").length;

  return (
    <div className="grid gap-8" data-tour="budget-cuts">
      <StatRow
        items={[
          {
            label: "Could save",
            value: `${money(totalSavings, true)}/mo`,
            hint: `${money(totalSavings * 12, true)} a year`,
            tone: "positive",
          },
          { label: "Goals", value: `${plan.cutGoals.length}` },
          {
            label: "Done",
            value: `${doneCount} of ${plan.cutGoals.length}`,
            tone: doneCount > 0 ? "positive" : "default",
          },
        ]}
      />

      <Section
        title="Cut goals"
        description={
          hasSavedPlan
            ? "Ranked by impact. Track your progress as you go."
            : "Ranked by impact. Changing a status saves this month's plan."
        }
      >
        {plan.cutGoals.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <BadgeCheck className="h-7 w-7 text-white/45" />
            <p className="mt-3 text-sm font-medium text-white">No cut goals needed.</p>
            <p className="mt-1 text-xs dashboard-text-muted">
              Your recent spending doesn&apos;t show categories with room to save.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {plan.cutGoals.map((goal) => (
              <CutGoalRow key={goal.id} goal={goal} onStatusChange={onStatusChange} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Framework
// ---------------------------------------------------------------------------

function FrameworkBucket({ bucket }: { bucket: BudgetFrameworkBucket }) {
  const overTarget = bucket.deltaAmount > 0;

  return (
    <div className="min-w-0 pr-5 sm:pl-5 sm:first:pl-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-white">{bucket.label}</p>
        <p className="text-xs text-white/40">target {percent(bucket.targetPercent * 100)}</p>
      </div>
      <p className="dashboard-metric-value mt-1 text-3xl leading-none text-white">
        {bucket.actualPercent.toFixed(1)}%
      </p>
      <div className="mt-3">
        <RatioBar
          color={overTarget ? "var(--dashboard-warning)" : undefined}
          max={Math.max(bucket.targetAmount, bucket.actualAmount, 1)}
          value={bucket.actualAmount}
        />
      </div>
      <p className="mt-2 text-xs text-white/50">
        {money(bucket.actualAmount)} of {money(bucket.targetAmount)} ·{" "}
        <span className={overTarget ? "dashboard-text-warning" : "dashboard-text-positive"}>
          {money(Math.abs(bucket.deltaAmount))} {overTarget ? "over" : "under"}
        </span>
      </p>
    </div>
  );
}

function FrameworkTab({ plan }: { plan: BudgetPlan }) {
  const { framework } = plan;

  return (
    <div className="grid gap-6" data-tour="budget-framework">
      <p className="max-w-2xl text-sm leading-6 text-white/65">
        How your spending splits against the 50/30/20 guideline. It&apos;s a reference point only;
        it doesn&apos;t change your plan.
      </p>

      <div className="grid gap-6 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-white/[0.08]">
        <FrameworkBucket bucket={framework.buckets.needs} />
        <FrameworkBucket bucket={framework.buckets.wants} />
        <FrameworkBucket bucket={framework.buckets.savings} />
      </div>

      <Warnings warnings={framework.warnings} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function BudgetPage() {
  const {
    activePlan,
    error,
    hasSavedPlan,
    loading,
    month,
    monthKey,
    saveMonthlyPlan,
    saving,
    setMonth,
    updateCutGoal,
  } = useBudgetCoach();
  const [activeTab, setActiveTab] = useState<BudgetCoachTab>("assessment");

  const handleSavePlan = async (planOverride?: BudgetPlan) => {
    const saved = await saveMonthlyPlan(planOverride);
    toast.success(`Budget plan saved for ${saved.monthKey}.`);
    return saved;
  };

  const handleCutStatusChange = async (
    goalId: string,
    status: BudgetCutGoal["status"]
  ) => {
    await updateCutGoal(goalId, { status });
    toast.success("Cut goal updated.");
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Budget Coach" description="Building your monthly plan" />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (error || !activePlan) {
    return (
      <div className="space-y-6">
        <PageHeader title="Budget Coach" description="Could not load the budget system" />
        <div className="flex flex-col items-center py-12 text-center">
          <AlertTriangle className="h-7 w-7 dashboard-text-warning" />
          <p className="mt-3 text-sm font-medium text-white">
            {error?.message || "No budget plan could be generated."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-tour="budget-page">
      <PageHeader
        title="Budget Coach"
        description={`${hasSavedPlan ? "Saved plan" : "Draft plan from your recent spending"} for ${monthKey}`}
        actions={
          <>
            <MonthSelector value={month} onChange={setMonth} />
            <Button variant="outline" asChild>
              <Link href="/budget/edit">
                <Pencil className="h-4 w-4" />
                Defaults
              </Link>
            </Button>
            <Button
              disabled={saving || hasSavedPlan}
              onClick={() => handleSavePlan()}
              title={hasSavedPlan ? "This month already has a saved plan" : undefined}
            >
              <Save className="h-4 w-4" />
              {hasSavedPlan ? "Saved" : saving ? "Saving..." : "Save Plan"}
            </Button>
          </>
        }
      />

      <div data-tour="budget-tabs">
        <TabBar activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {activeTab === "assessment" ? <AssessmentTab plan={activePlan} /> : null}
      {activeTab === "plan" ? (
        <PlanTab
          key={`${activePlan.monthKey}-${hasSavedPlan ? "saved" : "draft"}`}
          hasSavedPlan={hasSavedPlan}
          onSave={handleSavePlan}
          plan={activePlan}
          saving={saving}
        />
      ) : null}
      {activeTab === "cuts" ? (
        <CutsTab
          hasSavedPlan={hasSavedPlan}
          onStatusChange={handleCutStatusChange}
          plan={activePlan}
        />
      ) : null}
      {activeTab === "framework" ? <FrameworkTab plan={activePlan} /> : null}
    </div>
  );
}
