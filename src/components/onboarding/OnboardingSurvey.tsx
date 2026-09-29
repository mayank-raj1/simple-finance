"use client";

import {
  useEffect,
  useMemo,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BriefcaseBusiness,
  Car,
  Check,
  GraduationCap,
  GripVertical,
  HeartHandshake,
  Home,
  Landmark,
  Loader2,
  Plane,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Umbrella,
  UserRound,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { DemoOnboardingHint } from "@/components/demo/DemoOnboardingHint";
import { isDemoMode } from "@/lib/demo/config";
import { startDemoTour } from "@/lib/demo/tourState";
import { useOnboardingSurvey } from "@/lib/hooks/useOnboardingSurvey";
import {
  ONBOARDING_TOTAL_STEPS,
  type EmergencyFundStatus,
  type EmploymentStatus,
  type GoalType,
  type HandsOnLevel,
  type HouseholdSize,
  type IncomeConsistency,
  type OnboardingGoal,
  type OnboardingStepIndex,
  type OnboardingSurveyData,
  type RiskTolerance,
  type SavingsRange,
  type SpendingPreference,
} from "@/lib/types/onboarding";
import { cn } from "@/lib/utils";
import {
  DEFAULT_SPENDING_PREFERENCE_RANK,
  DEBT_TYPES,
  GOAL_OPTIONS,
  SPENDING_PREFERENCE_LABELS,
  getTotalFixedExpensesCents,
  getTotalMonthlyIncomeCents,
  moveArrayItem,
  reorderGoals,
  reorderSpendingPreferences,
  validateOnboardingStep,
} from "@/lib/utils/onboardingSurvey";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

type StepMeta = {
  eyebrow: string;
  title: string;
  description: string;
  icon: typeof UserRound;
};

const STEPS: StepMeta[] = [
  {
    eyebrow: "Profile",
    title: "About you",
    description: "A few basics help the plan fit your household and local context.",
    icon: UserRound,
  },
  {
    eyebrow: "Cash in",
    title: "Your income",
    description: "Tell us what usually lands in your account each month.",
    icon: Banknote,
  },
  {
    eyebrow: "Baseline",
    title: "Fixed expenses",
    description: "Capture the bills that show up before discretionary spending starts.",
    icon: Home,
  },
  {
    eyebrow: "Position",
    title: "Financial situation",
    description: "Savings, debt, investing, and emergency fund context shape the first plan.",
    icon: ShieldCheck,
  },
  {
    eyebrow: "Direction",
    title: "Life goals",
    description: "Choose the outcomes you want the plan to organize around.",
    icon: Target,
  },
  {
    eyebrow: "Style",
    title: "Spending preferences",
    description: "Rank tradeoffs and set the categories you want protected.",
    icon: SlidersHorizontal,
  },
  {
    eyebrow: "Launch",
    title: "Review and generate",
    description: "Confirm the profile, then request a plan from the next-generation engine.",
    icon: Sparkles,
  },
];

const LOCATION_OPTIONS = [
  { value: "AB", label: "Alberta" },
  { value: "BC", label: "British Columbia" },
  { value: "MB", label: "Manitoba" },
  { value: "NB", label: "New Brunswick" },
  { value: "NL", label: "Newfoundland and Labrador" },
  { value: "NS", label: "Nova Scotia" },
  { value: "NT", label: "Northwest Territories" },
  { value: "NU", label: "Nunavut" },
  { value: "ON", label: "Ontario" },
  { value: "PE", label: "Prince Edward Island" },
  { value: "QC", label: "Quebec" },
  { value: "SK", label: "Saskatchewan" },
  { value: "YT", label: "Yukon" },
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
];

const EMPLOYMENT_OPTIONS: Array<{
  value: EmploymentStatus;
  label: string;
  description: string;
}> = [
  { value: "full-time", label: "Full-time", description: "Stable primary employment" },
  { value: "part-time", label: "Part-time", description: "Reduced or variable hours" },
  { value: "self-employed", label: "Self-employed", description: "Business or freelance income" },
  { value: "student", label: "Student", description: "School comes first" },
  { value: "unemployed", label: "Unemployed", description: "Between jobs or not working" },
];

const HOUSEHOLD_OPTIONS: Array<{
  value: HouseholdSize;
  label: string;
  description: string;
}> = [
  { value: "just-me", label: "Just me", description: "One-person household" },
  { value: "couple", label: "Couple", description: "Two adults sharing finances" },
  { value: "family-with-kids", label: "Family with kids", description: "Dependents in the plan" },
];

const SAVINGS_OPTIONS: Array<{ value: SavingsRange; label: string; description: string }> = [
  { value: "none", label: "None", description: "Starting from zero" },
  { value: "under-1k", label: "Under $1K", description: "A small cash buffer" },
  { value: "1k-10k", label: "$1K to $10K", description: "A foundation is forming" },
  { value: "10k-50k", label: "$10K to $50K", description: "Solid savings base" },
  { value: "50k-plus", label: "$50K+", description: "Strong savings position" },
];

const EMERGENCY_FUND_OPTIONS: Array<{
  value: EmergencyFundStatus;
  label: string;
  description: string;
}> = [
  { value: "none", label: "None", description: "No dedicated emergency fund yet" },
  { value: "partial-1-3mo", label: "Partial", description: "One to three months covered" },
  { value: "full-3-6mo", label: "Full", description: "Three to six months covered" },
  { value: "robust-6mo-plus", label: "Robust", description: "Six or more months covered" },
];

const RISK_OPTIONS: Array<{ value: RiskTolerance; label: string; description: string }> = [
  { value: "conservative", label: "Conservative", description: "Protect stability first" },
  { value: "moderate", label: "Moderate", description: "Balance safety and upside" },
  { value: "aggressive", label: "Aggressive", description: "Optimize for long-term growth" },
];

const HANDS_ON_OPTIONS: Array<{ value: HandsOnLevel; label: string; description: string }> = [
  { value: "set-and-forget", label: "Set and forget", description: "Keep it mostly automated" },
  { value: "monthly-review", label: "Monthly review", description: "Check in around month end" },
  { value: "weekly-management", label: "Weekly management", description: "Stay close to the details" },
];

const UNTOUCHABLE_CATEGORY_OPTIONS = [
  "Rent or mortgage",
  "Groceries",
  "Utilities",
  "Insurance",
  "Healthcare",
  "Childcare",
  "Transportation",
  "Debt payments",
  "Savings",
  "Family support",
];

const GOAL_ICONS: Record<GoalType, typeof Target> = {
  business: BriefcaseBusiness,
  car: Car,
  custom: Plus,
  education: GraduationCap,
  "early-retirement": Umbrella,
  "emergency-fund": ShieldCheck,
  "home-down-payment": Home,
  investments: Landmark,
  "pay-off-debt": WalletCards,
  vacation: Plane,
  wedding: HeartHandshake,
};

function createId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatCurrency(cents: number | null | undefined, currency: string, compact = false): string {
  const amount = (cents ?? 0) / 100;

  try {
    return new Intl.NumberFormat(undefined, {
      currency,
      maximumFractionDigits: compact ? 0 : 2,
      minimumFractionDigits: compact ? 0 : 2,
      notation: compact && Math.abs(amount) >= 1000000 ? "compact" : "standard",
      style: "currency",
    }).format(amount);
  } catch {
    return new Intl.NumberFormat(undefined, {
      currency: "USD",
      maximumFractionDigits: compact ? 0 : 2,
      minimumFractionDigits: compact ? 0 : 2,
      style: "currency",
    }).format(amount);
  }
}

function parseCurrencyToCents(value: string): number | null {
  const normalized = value.replace(/[^\d.-]/g, "");

  if (!normalized || normalized === "." || normalized === "-" || normalized === "-.") {
    return null;
  }

  const amount = Number(normalized);

  if (!Number.isFinite(amount)) {
    return null;
  }

  return Math.max(0, Math.round(amount * 100));
}

function getRankTargetId(event: ReactPointerEvent<HTMLElement>) {
  const target = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>("[data-rank-id]");

  return target?.dataset.rankId ?? null;
}

function FieldShell({
  children,
  description,
  label,
}: {
  children: ReactNode;
  description?: string;
  label: string;
}) {
  return (
    <div className="grid gap-2">
      <div className="grid gap-1">
        <Label className="text-sm text-white">{label}</Label>
        {description ? <p className="text-xs leading-5 text-white/48">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

function CurrencyInput({
  currency,
  id,
  label,
  onChange,
  placeholder,
  value,
}: {
  currency: string;
  id: string;
  label: string;
  onChange: (value: number | null) => void;
  placeholder?: string;
  value: number | null;
}) {
  const [focused, setFocused] = useState(false);
  const [draftValue, setDraftValue] = useState("");
  const displayValue = focused ? draftValue : value === null ? "" : formatCurrency(value, currency);

  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-sm text-white">
        {label}
      </Label>
      <Input
        id={id}
        inputMode="decimal"
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          setDraftValue(event.target.value);
          onChange(parseCurrencyToCents(event.target.value));
        }}
        onFocus={() => {
          setFocused(true);
          setDraftValue(value === null ? "" : String(value / 100));
        }}
        placeholder={placeholder ?? formatCurrency(0, currency)}
        value={displayValue}
      />
    </div>
  );
}

function ChoiceCard<T extends string>({
  description,
  label,
  onSelect,
  selected,
  value,
}: {
  description?: string;
  label: string;
  onSelect: (value: T) => void;
  selected: boolean;
  value: T;
}) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-white transition-colors",
        selected
          ? "border-white/60 bg-white/[0.06]"
          : "border-white/10 hover:border-white/25 hover:bg-white/[0.03]"
      )}
      onClick={() => onSelect(value)}
      type="button"
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border",
          selected ? "border-white bg-white shadow-[inset_0_0_0_3px_#1b1a18]" : "border-white/30"
        )}
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-5 text-white/48">{description}</span>
        ) : null}
      </span>
    </button>
  );
}

function ValidationPanel({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  if (errors.length === 0 && warnings.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2" aria-live="polite">
      {errors.map((error) => (
        <div className="flex items-start gap-2 text-sm leading-5 text-red-200" key={error}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ))}
      {warnings.map((warning) => (
        <div className="flex items-start gap-2 text-sm leading-5 text-amber-200/90" key={warning}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{warning}</span>
        </div>
      ))}
    </div>
  );
}

function SummaryTile({
  description,
  label,
  value,
}: {
  description: string;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-white/50">{label}</p>
      <p className="dashboard-metric-value mt-1 text-2xl leading-none text-white">{value}</p>
      <p className="mt-1 text-xs leading-5 text-white/40">{description}</p>
    </div>
  );
}

function NativeSelect({
  children,
  id,
  onChange,
  value,
}: {
  children: ReactNode;
  id: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <select
      className="h-10 w-full rounded-lg border border-white/10 bg-[#201f1d] px-3 text-sm text-white shadow-xs outline-none transition-all focus:border-white/35 focus:ring-4 focus:ring-white/10"
      id={id}
      onChange={(event) => onChange(event.target.value)}
      value={value}
    >
      {children}
    </select>
  );
}

export function OnboardingSurvey() {
  const router = useRouter();
  const { loading: authLoading, user } = useAuth();
  const {
    error,
    loading,
    requestPlanGeneration,
    saveProgress,
    saving,
    setSurvey,
    survey,
  } = useOnboardingSurvey();
  const [activeStep, setActiveStep] = useState<OnboardingStepIndex>(0);
  const [showValidation, setShowValidation] = useState(false);
  const [draggingGoalId, setDraggingGoalId] = useState<string | null>(null);
  const [draggingPreference, setDraggingPreference] = useState<SpendingPreference | null>(null);
  const step = STEPS[activeStep];
  const totalIncome = getTotalMonthlyIncomeCents(survey);
  const totalFixedExpenses = getTotalFixedExpensesCents(survey);
  const validation = useMemo(
    () => validateOnboardingStep(survey, activeStep),
    [activeStep, survey]
  );
  const progressValue = ((activeStep + 1) / ONBOARDING_TOTAL_STEPS) * 100;

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [authLoading, router, user]);

  useEffect(() => {
    if (!loading) {
      setActiveStep(survey.currentStep);
    }
  }, [loading, survey.currentStep]);

  function updateSurvey(updater: (current: OnboardingSurveyData) => OnboardingSurveyData) {
    setShowValidation(false);
    setSurvey((current) => updater(current));
  }

  function updateGoal(goalId: string, patch: Partial<OnboardingGoal>) {
    updateSurvey((current) => ({
      ...current,
      goals: current.goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              ...patch,
            }
          : goal
      ),
    }));
  }

  function reorderGoalById(fromId: string, toId: string) {
    if (fromId === toId) return;

    updateSurvey((current) => ({
      ...current,
      goals: reorderGoals(current.goals, fromId, toId),
    }));
  }

  function reorderPreferenceById(fromValue: SpendingPreference, toValue: SpendingPreference) {
    if (fromValue === toValue) return;

    updateSurvey((current) => ({
      ...current,
      preferences: {
        ...current.preferences,
        spendingPreferenceRank: reorderSpendingPreferences(
          current.preferences.spendingPreferenceRank,
          fromValue,
          toValue
        ),
      },
    }));
  }

  async function goToStep(nextStep: OnboardingStepIndex) {
    const saved = await saveProgress({ ...survey, currentStep: nextStep }, nextStep);
    setActiveStep(saved.currentStep);
    setShowValidation(false);
  }

  async function handleNext() {
    const currentValidation = validateOnboardingStep(survey, activeStep);

    if (currentValidation.errors.length > 0) {
      setShowValidation(true);
      return;
    }

    if (activeStep === 6) {
      await handleGeneratePlan();
      return;
    }

    const nextStep = Math.min(activeStep + 1, 6) as OnboardingStepIndex;

    try {
      await goToStep(nextStep);
    } catch (saveError) {
      toast.error((saveError as Error).message || "Could not save this step.");
    }
  }

  async function handleBack() {
    if (activeStep === 0) return;

    const previousStep = Math.max(activeStep - 1, 0) as OnboardingStepIndex;

    try {
      await goToStep(previousStep);
    } catch (saveError) {
      toast.error((saveError as Error).message || "Could not save this step.");
    }
  }

  async function handleGeneratePlan() {
    const invalidStep = ([0, 1, 2, 3, 4, 5] as OnboardingStepIndex[]).find(
      (candidateStep) => validateOnboardingStep(survey, candidateStep).errors.length > 0
    );

    if (invalidStep !== undefined) {
      setActiveStep(invalidStep);
      setShowValidation(true);
      toast.error("Finish the highlighted step before generating a plan.");
      return;
    }

    try {
      await requestPlanGeneration(survey);
      toast.success("Plan generation requested. Your survey is saved.");
      if (isDemoMode) {
        finishDemoOnboarding();
      }
    } catch (generationError) {
      toast.error((generationError as Error).message || "Could not request plan generation.");
    }
  }

  function finishDemoOnboarding() {
    startDemoTour(0);
    router.push("/");
  }

  async function handleSkipDemoOnboarding() {
    try {
      await requestPlanGeneration(survey);
    } catch {
      // Non-blocking in the demo; continue to the dashboard regardless.
    }
    finishDemoOnboarding();
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface px-4 text-white">
        <div className="flex items-center gap-3 text-sm text-white/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your onboarding survey
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const visibleErrors = showValidation ? validation.errors : [];
  const visibleWarnings = validation.warnings;

  return (
    <main className="min-h-dvh bg-surface px-4 py-5 text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-6xl flex-col gap-5">
        {isDemoMode ? (
          <DemoOnboardingHint disabled={saving} onSkip={() => void handleSkipDemoOnboarding()} />
        ) : null}
        <header className="grid gap-4">
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3 text-xs text-white/50">
              <span>
                Step {activeStep + 1} of {ONBOARDING_TOTAL_STEPS}
              </span>
              <span>{Math.round(progressValue)}%</span>
            </div>
            <Progress className="h-1" value={progressValue} />
          </div>
          <div className="min-w-0">
            <h1 className="dashboard-display text-4xl leading-none text-white sm:text-5xl">
              {step.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">{step.description}</p>
          </div>
        </header>

        <div className="grid flex-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <aside className="hidden border-r border-white/[0.08] pr-6 lg:block">
            <nav className="grid gap-0.5">
              {STEPS.map((item, index) => {
                const Icon = item.icon;
                const selected = activeStep === index;
                const completed = survey.currentStep > index || survey.generationStatus === "requested";

                return (
                  <button
                    aria-current={selected ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors",
                      selected
                        ? "bg-white/[0.06] font-medium text-white"
                        : "text-white/50 hover:text-white"
                    )}
                    key={item.title}
                    onClick={() => {
                      setActiveStep(index as OnboardingStepIndex);
                      setShowValidation(false);
                    }}
                    type="button"
                  >
                    <span
                      className={cn(
                        "flex w-4 shrink-0 justify-center",
                        completed && !selected ? "text-emerald-300" : ""
                      )}
                    >
                      {completed && !selected ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 truncate">{item.title}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="grid min-w-0 content-start gap-5">
            {error ? (
              <div className="text-sm text-red-200">
                {error.message}
              </div>
            ) : null}

            <ValidationPanel errors={visibleErrors} warnings={visibleWarnings} />

            <div
              className="animate-in fade-in slide-in-from-right-2 duration-300 motion-reduce:animate-none"
              key={activeStep}
            >
              {activeStep === 0 ? renderAboutStep() : null}
              {activeStep === 1 ? renderIncomeStep() : null}
              {activeStep === 2 ? renderFixedExpensesStep() : null}
              {activeStep === 3 ? renderSituationStep() : null}
              {activeStep === 4 ? renderGoalsStep() : null}
              {activeStep === 5 ? renderPreferencesStep() : null}
              {activeStep === 6 ? renderReviewStep() : null}
            </div>

            <footer className="mt-2 flex flex-col-reverse gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                className="w-full sm:w-auto"
                disabled={activeStep === 0 || saving}
                onClick={handleBack}
                type="button"
                variant="maybe-outline"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <span className="text-center text-xs text-white/40 sm:text-left">
                  {saving ? "Saving progress..." : "Progress saves when you move between steps."}
                </span>
                <Button
                  className="w-full sm:w-auto"
                  disabled={saving}
                  onClick={handleNext}
                  size="lg"
                  type="button"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {activeStep === 6 ? "Generate My Plan" : "Next"}
                  {activeStep === 6 ? <Sparkles className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </Button>
              </div>
            </footer>
          </section>
        </div>
      </div>
    </main>
  );

  function renderAboutStep() {
    return (
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <FieldShell label="Age" description="Used for age-appropriate timelines and risk framing.">
            <Input
              min={13}
              onChange={(event) =>
                updateSurvey((current) => ({
                  ...current,
                  aboutYou: {
                    ...current.aboutYou,
                    age: event.target.value ? Number(event.target.value) : null,
                  },
                }))
              }
              placeholder="32"
              type="number"
              value={survey.aboutYou.age ?? ""}
            />
          </FieldShell>

          <FieldShell label="Province or state" description="Supports regional guidance later.">
            <NativeSelect
              id="location"
              onChange={(location) =>
                updateSurvey((current) => ({
                  ...current,
                  aboutYou: { ...current.aboutYou, location },
                }))
              }
              value={survey.aboutYou.location}
            >
              <option value="">Choose a location</option>
              {LOCATION_OPTIONS.map((location) => (
                <option key={location.value} value={location.value}>
                  {location.label}
                </option>
              ))}
            </NativeSelect>
          </FieldShell>
        </div>

        <FieldShell label="Employment status">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {EMPLOYMENT_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(employmentStatus) =>
                  updateSurvey((current) => ({
                    ...current,
                    aboutYou: { ...current.aboutYou, employmentStatus },
                  }))
                }
                selected={survey.aboutYou.employmentStatus === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>

        <FieldShell label="Household size">
          <div className="grid gap-3 md:grid-cols-3">
            {HOUSEHOLD_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(householdSize) =>
                  updateSurvey((current) => ({
                    ...current,
                    aboutYou: { ...current.aboutYou, householdSize },
                  }))
                }
                selected={survey.aboutYou.householdSize === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>
      </div>
    );
  }

  function renderIncomeStep() {
    return (
      <div className="grid gap-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="grid gap-4">
            <CurrencyInput
              currency={survey.currency}
              id="monthly-income"
              label="Monthly take-home income"
              onChange={(monthlyTakeHomeCents) =>
                updateSurvey((current) => ({
                  ...current,
                  income: { ...current.income, monthlyTakeHomeCents },
                }))
              }
              value={survey.income.monthlyTakeHomeCents}
            />

            <FieldShell label="Income pattern">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    value: "consistent" as IncomeConsistency,
                    label: "Salaried or consistent",
                    description: "Most months look similar.",
                  },
                  {
                    value: "variable" as IncomeConsistency,
                    label: "Freelance or variable",
                    description: "Income changes meaningfully month to month.",
                  },
                ].map((option) => (
                  <ChoiceCard
                    description={option.description}
                    key={option.value}
                    label={option.label}
                    onSelect={(consistency) =>
                      updateSurvey((current) => ({
                        ...current,
                        income: { ...current.income, consistency },
                      }))
                    }
                    selected={survey.income.consistency === option.value}
                    value={option.value}
                  />
                ))}
              </div>
            </FieldShell>
          </div>

          <SummaryTile
            description="Primary income plus optional sources."
            label="Total monthly income"
            value={formatCurrency(totalIncome, survey.currency, true)}
          />
        </div>

        <div className="grid gap-3 border-t border-white/[0.08] pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Additional income sources</h2>
              <p className="mt-1 text-xs leading-5 text-white/48">Optional side income, benefits, support, or recurring transfers.</p>
            </div>
            <Button
              onClick={() =>
                updateSurvey((current) => ({
                  ...current,
                  income: {
                    ...current.income,
                    additionalSources: [
                      ...current.income.additionalSources,
                      {
                        id: createId("income"),
                        label: "",
                        monthlyAmountCents: null,
                      },
                    ],
                  },
                }))
              }
              type="button"
              variant="maybe-outline"
            >
              <Plus className="h-4 w-4" />
              Add source
            </Button>
          </div>

          {survey.income.additionalSources.length === 0 ? (
            <p className="text-sm text-white/42">
              No extra income sources added.
            </p>
          ) : (
            <div className="grid gap-3">
              {survey.income.additionalSources.map((source) => (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem_auto] md:items-end" key={source.id}>
                  <div className="grid gap-2">
                    <Label htmlFor={`${source.id}-label`} className="text-sm text-white">
                      Source label
                    </Label>
                    <Input
                      id={`${source.id}-label`}
                      onChange={(event) =>
                        updateSurvey((current) => ({
                          ...current,
                          income: {
                            ...current.income,
                            additionalSources: current.income.additionalSources.map((candidate) =>
                              candidate.id === source.id
                                ? { ...candidate, label: event.target.value }
                                : candidate
                            ),
                          },
                        }))
                      }
                      placeholder="Rental income"
                      value={source.label}
                    />
                  </div>
                  <CurrencyInput
                    currency={survey.currency}
                    id={`${source.id}-amount`}
                    label="Monthly amount"
                    onChange={(monthlyAmountCents) =>
                      updateSurvey((current) => ({
                        ...current,
                        income: {
                          ...current.income,
                          additionalSources: current.income.additionalSources.map((candidate) =>
                            candidate.id === source.id
                              ? { ...candidate, monthlyAmountCents }
                              : candidate
                          ),
                        },
                      }))
                    }
                    value={source.monthlyAmountCents}
                  />
                  <Button
                    aria-label={`Remove ${source.label || "income source"}`}
                    onClick={() =>
                      updateSurvey((current) => ({
                        ...current,
                        income: {
                          ...current.income,
                          additionalSources: current.income.additionalSources.filter(
                            (candidate) => candidate.id !== source.id
                          ),
                        },
                      }))
                    }
                    size="icon"
                    type="button"
                    variant="maybe-ghost"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderFixedExpensesStep() {
    const expenseRatio = totalIncome > 0 ? Math.min(100, Math.round((totalFixedExpenses / totalIncome) * 100)) : 0;

    return (
      <div className="grid gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <CurrencyInput
            currency={survey.currency}
            id="rent-mortgage"
            label="Rent or mortgage"
            onChange={(rentMortgageCents) =>
              updateSurvey((current) => ({
                ...current,
                fixedExpenses: { ...current.fixedExpenses, rentMortgageCents },
              }))
            }
            value={survey.fixedExpenses.rentMortgageCents}
          />
          <CurrencyInput
            currency={survey.currency}
            id="utilities"
            label="Utilities estimate"
            onChange={(utilitiesCents) =>
              updateSurvey((current) => ({
                ...current,
                fixedExpenses: { ...current.fixedExpenses, utilitiesCents },
              }))
            }
            value={survey.fixedExpenses.utilitiesCents}
          />
          <CurrencyInput
            currency={survey.currency}
            id="insurance"
            label="Insurance payments"
            onChange={(insuranceCents) =>
              updateSurvey((current) => ({
                ...current,
                fixedExpenses: { ...current.fixedExpenses, insuranceCents },
              }))
            }
            value={survey.fixedExpenses.insuranceCents}
          />
          <CurrencyInput
            currency={survey.currency}
            id="loans"
            label="Loan payments"
            onChange={(loanPaymentsCents) =>
              updateSurvey((current) => ({
                ...current,
                fixedExpenses: { ...current.fixedExpenses, loanPaymentsCents },
              }))
            }
            value={survey.fixedExpenses.loanPaymentsCents}
          />
          <CurrencyInput
            currency={survey.currency}
            id="subscriptions"
            label="Subscriptions"
            onChange={(subscriptionsCents) =>
              updateSurvey((current) => ({
                ...current,
                fixedExpenses: { ...current.fixedExpenses, subscriptionsCents },
              }))
            }
            value={survey.fixedExpenses.subscriptionsCents}
          />
        </div>

        <div className="grid gap-4 border-t border-white/[0.08] pt-5 md:grid-cols-[14rem_minmax(0,1fr)] md:items-center">
          <SummaryTile
            description="Recurring obligations before flexible spending."
            label="Fixed expenses"
            value={formatCurrency(totalFixedExpenses, survey.currency, true)}
          />
          <div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-white/58">Fixed expense load</span>
              <span className="font-medium text-white">{expenseRatio}% of income</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  expenseRatio > 80
                    ? "bg-red-300"
                    : expenseRatio > 60
                      ? "bg-amber-300"
                      : "bg-emerald-300"
                )}
                style={{ width: `${expenseRatio}%` }}
              />
            </div>
            <p className="mt-2 text-xs leading-5 text-white/45">
              A high fixed load limits flexibility, so the generated plan will treat it as a constraint.
            </p>
          </div>
        </div>
      </div>
    );
  }

  function renderSituationStep() {
    const selectedDebtTypes = new Set(survey.situation.debts.map((debt) => debt.type));

    return (
      <div className="grid gap-5">
        <FieldShell label="Existing savings">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {SAVINGS_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(savingsRange) =>
                  updateSurvey((current) => ({
                    ...current,
                    situation: { ...current.situation, savingsRange },
                  }))
                }
                selected={survey.situation.savingsRange === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>

        <FieldShell label="Existing debt" description="Select every debt type that applies, then add an approximate balance.">
          <div className="grid gap-3 md:grid-cols-2">
            {DEBT_TYPES.map((debtType) => {
              const selectedDebt = survey.situation.debts.find((debt) => debt.type === debtType.value);

              return (
                <div className="py-1" key={debtType.value}>
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={selectedDebtTypes.has(debtType.value)}
                      onCheckedChange={(checked) =>
                        updateSurvey((current) => ({
                          ...current,
                          situation: {
                            ...current.situation,
                            debts: checked
                              ? [
                                  ...current.situation.debts,
                                  { type: debtType.value, amountCents: null },
                                ]
                              : current.situation.debts.filter((debt) => debt.type !== debtType.value),
                          },
                        }))
                      }
                    />
                    <span className="text-sm font-medium text-white">{debtType.label}</span>
                  </div>
                  {selectedDebt ? (
                    <div className="mt-3">
                      <CurrencyInput
                        currency={survey.currency}
                        id={`${debtType.value}-debt`}
                        label="Balance"
                        onChange={(amountCents) =>
                          updateSurvey((current) => ({
                            ...current,
                            situation: {
                              ...current.situation,
                              debts: current.situation.debts.map((debt) =>
                                debt.type === debtType.value ? { ...debt, amountCents } : debt
                              ),
                            },
                          }))
                        }
                        value={selectedDebt.amountCents}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </FieldShell>

        <FieldShell label="Do you currently invest?">
          <div className="grid gap-3 md:grid-cols-2">
            <ChoiceCard
              description="Include monthly contribution details."
              label="Yes"
              onSelect={() =>
                updateSurvey((current) => ({
                  ...current,
                  situation: { ...current.situation, currentlyInvests: true },
                }))
              }
              selected={survey.situation.currentlyInvests === true}
              value="yes"
            />
            <ChoiceCard
              description="The plan can start with savings foundations."
              label="No"
              onSelect={() =>
                updateSurvey((current) => ({
                  ...current,
                  situation: {
                    ...current.situation,
                    currentlyInvests: false,
                    monthlyInvestmentCents: null,
                  },
                }))
              }
              selected={survey.situation.currentlyInvests === false}
              value="no"
            />
          </div>
        </FieldShell>

        {survey.situation.currentlyInvests ? (
          <CurrencyInput
            currency={survey.currency}
            id="monthly-investment"
            label="Monthly investment amount"
            onChange={(monthlyInvestmentCents) =>
              updateSurvey((current) => ({
                ...current,
                situation: { ...current.situation, monthlyInvestmentCents },
              }))
            }
            value={survey.situation.monthlyInvestmentCents}
          />
        ) : null}

        <FieldShell label="Emergency fund status">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {EMERGENCY_FUND_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(emergencyFundStatus) =>
                  updateSurvey((current) => ({
                    ...current,
                    situation: { ...current.situation, emergencyFundStatus },
                  }))
                }
                selected={survey.situation.emergencyFundStatus === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>
      </div>
    );
  }

  function renderGoalsStep() {
    const selectedGoalTypes = new Set(survey.goals.map((goal) => goal.type));
    const sortedGoals = survey.goals.slice().sort((left, right) => left.priority - right.priority);

    return (
      <div className="grid gap-5">
        <FieldShell label="Choose your goals" description="Select as many as apply. The first plan can handle open-ended goals too.">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {GOAL_OPTIONS.map((goalOption) => {
              const Icon = GOAL_ICONS[goalOption.type];
              const selected = selectedGoalTypes.has(goalOption.type);

              return (
                <button
                  className={cn(
                    "flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-white transition-colors",
                    selected
                      ? "border-white/60 bg-white/[0.06]"
                      : "border-white/10 hover:border-white/25 hover:bg-white/[0.03]"
                  )}
                  aria-pressed={selected}
                  key={goalOption.type}
                  onClick={() =>
                    updateSurvey((current) => {
                      const existing = current.goals.find((goal) => goal.type === goalOption.type);

                      if (existing) {
                        return {
                          ...current,
                          goals: current.goals
                            .filter((goal) => goal.type !== goalOption.type)
                            .map((goal, index) => ({ ...goal, priority: index + 1 })),
                        };
                      }

                      return {
                        ...current,
                        goals: [
                          ...current.goals,
                          {
                            id: createId("goal"),
                            type: goalOption.type,
                            label: goalOption.label,
                            ...(goalOption.type === "custom" ? { customLabel: "" } : {}),
                            targetAmountCents: null,
                            targetDate: null,
                            priority: current.goals.length + 1,
                          },
                        ],
                      };
                    })
                  }
                  type="button"
                >
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", selected ? "text-white" : "text-white/45")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{goalOption.label}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-white/45">
                      {goalOption.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </FieldShell>

        <div className="grid gap-3 border-t border-white/[0.08] pt-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Rank and detail selected goals</h2>
            <p className="mt-1 text-xs leading-5 text-white/48">
              Drag the handle, use touch, or move items with the arrow buttons. Target amounts are optional.
            </p>
          </div>

          {sortedGoals.length === 0 ? (
            <p className="text-sm text-white/42">
              Select a goal above to start ranking priorities.
            </p>
          ) : (
            <div className="grid">
              {sortedGoals.map((goal, index) => (
                <div
                  className={cn(
                    "border-b border-white/[0.06] py-3 transition-colors last:border-0",
                    draggingGoalId === goal.id && "bg-white/[0.04]"
                  )}
                  data-rank-id={goal.id}
                  draggable
                  key={goal.id}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (draggingGoalId) reorderGoalById(draggingGoalId, goal.id);
                  }}
                  onDragStart={() => setDraggingGoalId(goal.id)}
                  onDrop={() => setDraggingGoalId(null)}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                    <div className="flex items-center gap-3 lg:w-64">
                      <button
                        aria-label={`Drag ${goal.label}`}
                        className="touch-none rounded-md p-1.5 text-white/40 hover:bg-white/[0.06] hover:text-white"
                        onPointerDown={(event) => {
                          event.currentTarget.setPointerCapture(event.pointerId);
                          setDraggingGoalId(goal.id);
                        }}
                        onPointerMove={(event) => {
                          if (!draggingGoalId) return;
                          const targetId = getRankTargetId(event);
                          if (targetId) reorderGoalById(draggingGoalId, targetId);
                        }}
                        onPointerUp={() => setDraggingGoalId(null)}
                        type="button"
                      >
                        <GripVertical className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-xs text-white/42">Priority {index + 1}</p>
                        <p className="truncate text-sm font-semibold text-white">
                          {goal.type === "custom" ? goal.customLabel || "Custom goal" : goal.label}
                        </p>
                      </div>
                    </div>

                    <div className="grid flex-1 gap-3 md:grid-cols-2">
                      {goal.type === "custom" ? (
                        <div className="grid gap-2 md:col-span-2">
                          <Label htmlFor={`${goal.id}-custom`} className="text-sm text-white">
                            Custom goal name
                          </Label>
                          <Input
                            id={`${goal.id}-custom`}
                            onChange={(event) =>
                              updateGoal(goal.id, {
                                customLabel: event.target.value,
                                label: event.target.value || "Custom",
                              })
                            }
                            placeholder="Build a studio"
                            value={goal.customLabel ?? ""}
                          />
                        </div>
                      ) : null}
                      <CurrencyInput
                        currency={survey.currency}
                        id={`${goal.id}-target`}
                        label="Target amount"
                        onChange={(targetAmountCents) => updateGoal(goal.id, { targetAmountCents })}
                        value={goal.targetAmountCents}
                      />
                      <div className="grid gap-2">
                        <Label htmlFor={`${goal.id}-date`} className="text-sm text-white">
                          Target date
                        </Label>
                        <Input
                          id={`${goal.id}-date`}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={(event) =>
                            updateGoal(goal.id, { targetDate: event.target.value || null })
                          }
                          type="date"
                          value={goal.targetDate ?? ""}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 lg:flex-col">
                      <Button
                        aria-label={`Move ${goal.label} up`}
                        disabled={index === 0}
                        onClick={() =>
                          updateSurvey((current) => ({
                            ...current,
                            goals: moveArrayItem(sortedGoals, index, Math.max(0, index - 1)).map(
                              (nextGoal, nextIndex) => ({ ...nextGoal, priority: nextIndex + 1 })
                            ),
                          }))
                        }
                        size="icon-sm"
                        type="button"
                        variant="maybe-outline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 rotate-90" />
                      </Button>
                      <Button
                        aria-label={`Move ${goal.label} down`}
                        disabled={index === sortedGoals.length - 1}
                        onClick={() =>
                          updateSurvey((current) => ({
                            ...current,
                            goals: moveArrayItem(sortedGoals, index, Math.min(sortedGoals.length - 1, index + 1)).map(
                              (nextGoal, nextIndex) => ({ ...nextGoal, priority: nextIndex + 1 })
                            ),
                          }))
                        }
                        size="icon-sm"
                        type="button"
                        variant="maybe-outline"
                      >
                        <ArrowRight className="h-3.5 w-3.5 rotate-90" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderPreferencesStep() {
    return (
      <div className="grid gap-5">
        <div className="grid gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">What matters most?</h2>
            <p className="mt-1 text-xs leading-5 text-white/48">
              Put your strongest preference first. Drag, touch, or use arrow controls.
            </p>
          </div>

          <div className="grid">
            {survey.preferences.spendingPreferenceRank.map((preference, index) => (
              <div
                className={cn(
                  "flex items-center gap-3 border-b border-white/[0.06] py-2 transition-colors last:border-0",
                  draggingPreference === preference && "bg-white/[0.04]"
                )}
                data-rank-id={preference}
                draggable
                key={preference}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (draggingPreference) reorderPreferenceById(draggingPreference, preference);
                }}
                onDragStart={() => setDraggingPreference(preference)}
                onDrop={() => setDraggingPreference(null)}
              >
                <button
                  aria-label={`Drag ${SPENDING_PREFERENCE_LABELS[preference]}`}
                  className="touch-none rounded-md p-1.5 text-white/40 hover:bg-white/[0.06] hover:text-white"
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDraggingPreference(preference);
                  }}
                  onPointerMove={(event) => {
                    if (!draggingPreference) return;
                    const targetId = getRankTargetId(event) as SpendingPreference | null;
                    if (targetId) reorderPreferenceById(draggingPreference, targetId);
                  }}
                  onPointerUp={() => setDraggingPreference(null)}
                  type="button"
                >
                  <GripVertical className="h-4 w-4" />
                </button>
                <div className="w-4 shrink-0 text-sm tabular-nums text-white/45">
                  {index + 1}
                </div>
                <p className="min-w-0 flex-1 text-sm font-medium text-white">
                  {SPENDING_PREFERENCE_LABELS[preference]}
                </p>
                <div className="flex gap-2">
                  <Button
                    aria-label={`Move ${SPENDING_PREFERENCE_LABELS[preference]} up`}
                    disabled={index === 0}
                    onClick={() =>
                      updateSurvey((current) => ({
                        ...current,
                        preferences: {
                          ...current.preferences,
                          spendingPreferenceRank: moveArrayItem(
                            current.preferences.spendingPreferenceRank,
                            index,
                            Math.max(0, index - 1)
                          ),
                        },
                      }))
                    }
                    size="icon-sm"
                    type="button"
                    variant="maybe-outline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 rotate-90" />
                  </Button>
                  <Button
                    aria-label={`Move ${SPENDING_PREFERENCE_LABELS[preference]} down`}
                    disabled={index === DEFAULT_SPENDING_PREFERENCE_RANK.length - 1}
                    onClick={() =>
                      updateSurvey((current) => ({
                        ...current,
                        preferences: {
                          ...current.preferences,
                          spendingPreferenceRank: moveArrayItem(
                            current.preferences.spendingPreferenceRank,
                            index,
                            Math.min(DEFAULT_SPENDING_PREFERENCE_RANK.length - 1, index + 1)
                          ),
                        },
                      }))
                    }
                    size="icon-sm"
                    type="button"
                    variant="maybe-outline"
                  >
                    <ArrowRight className="h-3.5 w-3.5 rotate-90" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <FieldShell label="Untouchable categories" description="Pick categories the plan should avoid cutting unless absolutely necessary.">
          <div className="flex flex-wrap gap-2">
            {UNTOUCHABLE_CATEGORY_OPTIONS.map((category) => {
              const selected = survey.preferences.untouchableCategories.includes(category);

              return (
                <button
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition-colors",
                    selected
                      ? "border-white/60 bg-white/[0.06] text-white"
                      : "border-white/10 text-white/60 hover:border-white/25 hover:text-white"
                  )}
                  key={category}
                  onClick={() =>
                    updateSurvey((current) => ({
                      ...current,
                      preferences: {
                        ...current.preferences,
                        untouchableCategories: selected
                          ? current.preferences.untouchableCategories.filter((item) => item !== category)
                          : [...current.preferences.untouchableCategories, category],
                      },
                    }))
                  }
                  type="button"
                >
                  {category}
                </button>
              );
            })}
          </div>
        </FieldShell>

        <FieldShell label="Risk tolerance">
          <div className="grid gap-3 md:grid-cols-3">
            {RISK_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(riskTolerance) =>
                  updateSurvey((current) => ({
                    ...current,
                    preferences: { ...current.preferences, riskTolerance },
                  }))
                }
                selected={survey.preferences.riskTolerance === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>

        <FieldShell label="Hands-on level">
          <div className="grid gap-3 md:grid-cols-3">
            {HANDS_ON_OPTIONS.map((option) => (
              <ChoiceCard
                description={option.description}
                key={option.value}
                label={option.label}
                onSelect={(handsOnLevel) =>
                  updateSurvey((current) => ({
                    ...current,
                    preferences: { ...current.preferences, handsOnLevel },
                  }))
                }
                selected={survey.preferences.handsOnLevel === option.value}
                value={option.value}
              />
            ))}
          </div>
        </FieldShell>
      </div>
    );
  }

  function renderReviewStep() {
    const debtTotal = survey.situation.debts.reduce(
      (total, debt) => total + (debt.amountCents ?? 0),
      0
    );
    const topPreference = survey.preferences.spendingPreferenceRank[0];

    return (
      <div className="grid gap-5">
        {survey.generationStatus === "requested" ? (
          <p className="flex items-start gap-2 text-sm leading-6 text-emerald-200">
            <Sparkles className="mt-1 h-4 w-4 shrink-0" />
            <span>
              <span className="font-medium">Plan generation requested.</span>{" "}
              <span className="text-emerald-200/70">Your survey is saved and your plan is being prepared.</span>
            </span>
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-y-5 xl:grid-cols-4 xl:divide-x xl:divide-white/[0.08] [&>*]:pr-5 xl:[&>*:not(:first-child)]:pl-5">
          <SummaryTile
            description="Primary plus additional income."
            label="Monthly income"
            value={formatCurrency(totalIncome, survey.currency, true)}
          />
          <SummaryTile
            description="Recurring obligations."
            label="Fixed expenses"
            value={formatCurrency(totalFixedExpenses, survey.currency, true)}
          />
          <SummaryTile
            description="Selected balances."
            label="Debt"
            value={formatCurrency(debtTotal, survey.currency, true)}
          />
          <SummaryTile
            description="Top ranked tradeoff."
            label="Preference"
            value={topPreference ? SPENDING_PREFERENCE_LABELS[topPreference] : "Not ranked"}
          />
        </div>

        <div className="grid gap-3">
          {[
            {
              stepIndex: 0 as OnboardingStepIndex,
              title: "About you",
              rows: [
                ["Age", survey.aboutYou.age?.toString() ?? "Not set"],
                ["Location", LOCATION_OPTIONS.find((item) => item.value === survey.aboutYou.location)?.label ?? "Not set"],
                ["Employment", survey.aboutYou.employmentStatus || "Not set"],
                ["Household", survey.aboutYou.householdSize || "Not set"],
              ],
            },
            {
              stepIndex: 1 as OnboardingStepIndex,
              title: "Income",
              rows: [
                ["Take-home", formatCurrency(survey.income.monthlyTakeHomeCents, survey.currency)],
                ["Pattern", survey.income.consistency],
                ["Additional sources", survey.income.additionalSources.length.toString()],
                ["Total", formatCurrency(totalIncome, survey.currency)],
              ],
            },
            {
              stepIndex: 2 as OnboardingStepIndex,
              title: "Fixed expenses",
              rows: [
                ["Rent or mortgage", formatCurrency(survey.fixedExpenses.rentMortgageCents, survey.currency)],
                ["Utilities", formatCurrency(survey.fixedExpenses.utilitiesCents, survey.currency)],
                ["Insurance", formatCurrency(survey.fixedExpenses.insuranceCents, survey.currency)],
                ["Loans", formatCurrency(survey.fixedExpenses.loanPaymentsCents, survey.currency)],
              ],
            },
            {
              stepIndex: 3 as OnboardingStepIndex,
              title: "Situation",
              rows: [
                ["Savings", survey.situation.savingsRange || "Not set"],
                ["Debt types", survey.situation.debts.length.toString()],
                ["Investing", survey.situation.currentlyInvests === null ? "Not set" : survey.situation.currentlyInvests ? "Yes" : "No"],
                ["Emergency fund", survey.situation.emergencyFundStatus || "Not set"],
              ],
            },
            {
              stepIndex: 4 as OnboardingStepIndex,
              title: "Goals",
              rows: survey.goals.length
                ? survey.goals
                    .slice()
                    .sort((left, right) => left.priority - right.priority)
                    .map((goal) => [
                      `#${goal.priority}`,
                      `${goal.type === "custom" ? goal.customLabel || "Custom goal" : goal.label}${
                        goal.targetAmountCents ? `, ${formatCurrency(goal.targetAmountCents, survey.currency)}` : ""
                      }${goal.targetDate ? `, ${goal.targetDate}` : ""}`,
                    ])
                : [["Goals", "None selected"]],
            },
            {
              stepIndex: 5 as OnboardingStepIndex,
              title: "Preferences",
              rows: [
                ["Top priority", topPreference ? SPENDING_PREFERENCE_LABELS[topPreference] : "Not set"],
                ["Untouchables", survey.preferences.untouchableCategories.join(", ") || "None"],
                ["Risk tolerance", survey.preferences.riskTolerance || "Not set"],
                ["Management", survey.preferences.handsOnLevel || "Not set"],
              ],
            },
          ].map((section) => (
            <div className="border-t border-white/[0.08] pt-4" key={section.title}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">{section.title}</h2>
                <button
                  className="text-xs text-white/50 underline-offset-2 hover:text-white hover:underline"
                  onClick={() => {
                    setActiveStep(section.stepIndex);
                    setShowValidation(false);
                  }}
                  type="button"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-2 grid gap-x-8 gap-y-1.5 md:grid-cols-2">
                {section.rows.map(([label, value]) => (
                  <div className="flex items-baseline justify-between gap-4 text-sm" key={`${section.title}-${label}`}>
                    <dt className="shrink-0 text-white/45">{label}</dt>
                    <dd className="min-w-0 break-words text-right text-white/80">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    );
  }
}
