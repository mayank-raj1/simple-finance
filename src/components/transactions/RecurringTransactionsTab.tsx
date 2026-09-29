"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  CalendarClock,
  CircleDollarSign,
  Loader2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCcw,
  Repeat2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useCategories } from "@/lib/hooks/useCategories";
import { useRecurringTransactions } from "@/lib/hooks/useRecurringTransactions";
import type { Category } from "@/lib/types/category";
import type {
  RecurringTransaction,
  RecurringTransactionFormData,
  RecurringTransactionType,
} from "@/lib/types/recurring";
import { cn } from "@/lib/utils";
import { formatCurrencyAmount } from "@/lib/utils/currency";
import {
  calculateRecurringOverview,
  filterRecurringTransactions,
  getRecurringScheduleStatus,
  type RecurringOverview,
} from "@/lib/utils/recurringTransactionsData";
import {
  DashboardEmptyState,
  DashboardMetricCard,
  DashboardSectionHeader,
  DashboardSurface,
  DashboardToolbar,
} from "@/components/design-system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { RecurringTransactionFormSheet } from "@/components/transactions/RecurringTransactionFormSheet";

export interface RecurringTransactionsTabDependencies {
  categories: Category[];
  categoriesLoading: boolean;
}

export interface RecurringTransactionsTabState
  extends RecurringTransactionsTabDependencies {
  editingSchedule: RecurringTransaction | null;
  error: Error | null;
  formOpen: boolean;
  loading: boolean;
  overview: RecurringOverview;
  recurring: RecurringTransaction[];
  showInactive: boolean;
  syncing: boolean;
  visibleSchedules: RecurringTransaction[];
  handleDelete: (schedule: RecurringTransaction) => Promise<void>;
  handleEdit: (schedule: RecurringTransaction) => void;
  handleFormSubmit: (data: RecurringTransactionFormData) => Promise<void>;
  handlePause: (schedule: RecurringTransaction) => Promise<void>;
  handleResume: (schedule: RecurringTransaction) => Promise<void>;
  handleSync: () => Promise<void>;
  openCreateForm: () => void;
  setFormOpen: (open: boolean) => void;
  setShowInactive: (value: boolean) => void;
}

function formatRecurringFrequency(value: RecurringTransaction["frequency"]) {
  switch (value) {
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Biweekly";
    case "monthly":
      return "Monthly";
    case "yearly":
      return "Yearly";
    default: {
      const exhaustive: never = value;
      throw new Error(`Unsupported recurring frequency: ${exhaustive}`);
    }
  }
}

function formatRecurringType(value: RecurringTransactionType) {
  return value === "income" ? "Income" : "Expense";
}

function formatTimestamp(date: { toDate(): Date } | null | undefined) {
  if (!date) {
    return "Never";
  }

  return format(date.toDate(), "MMM d, yyyy");
}

function RecurringSummaryCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: typeof CalendarClock;
}) {
  return (
    <DashboardMetricCard
      description={description}
      icon={Icon}
      label={label}
      value={value}
    />
  );
}

function ScheduleStatusBadge({ schedule }: { schedule: RecurringTransaction }) {
  const status = getRecurringScheduleStatus(schedule);

  if (status === "paused") {
    return <Badge variant="dashboard-neutral">Paused</Badge>;
  }

  if (status === "overdue") {
    return <Badge variant="dashboard-critical">Overdue</Badge>;
  }

  if (status === "due-today") {
    return <Badge variant="dashboard-warning">Due today</Badge>;
  }

  return <Badge variant="dashboard-positive">Scheduled</Badge>;
}

function RecurringScheduleRow({
  schedule,
  onDelete,
  onEdit,
  onPause,
  onResume,
}: {
  schedule: RecurringTransaction;
  onDelete: (schedule: RecurringTransaction) => Promise<void>;
  onEdit: (schedule: RecurringTransaction) => void;
  onPause: (schedule: RecurringTransaction) => Promise<void>;
  onResume: (schedule: RecurringTransaction) => Promise<void>;
}) {
  return (
    <DashboardSurface
      className={cn(
        "rounded-3xl border border-white/8 bg-white/[0.03] transition-colors",
        !schedule.isActive && "border-white/5 bg-white/[0.015]"
      )}
      padding="sm"
      variant="soft"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-white">
                {schedule.name}
              </h3>
              <ScheduleStatusBadge schedule={schedule} />
              <Badge
                variant="outline"
                className="border-white/10 bg-white/[0.02] text-[#d4d4d8]"
              >
                {formatRecurringFrequency(schedule.frequency)}
              </Badge>
              <Badge
                variant="outline"
                className="border-white/10 bg-white/[0.02] text-[#d4d4d8]"
              >
                {formatRecurringType(schedule.type)}
              </Badge>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#9ca3af]">
              <span>
                {formatCurrencyAmount(schedule.amount, schedule.currency)}
              </span>
              {schedule.categoryName && (
                <>
                  <span className="text-white/20">•</span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          schedule.categoryColor ?? "rgba(255,255,255,0.35)",
                      }}
                    />
                    {schedule.categoryName}
                  </span>
                </>
              )}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="dashboard-pill-icon"
                className="h-9 w-9"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="border-white/10 bg-[#101216] text-white"
            >
              <DropdownMenuItem onClick={() => onEdit(schedule)}>
                <Pencil className="h-4 w-4" />
                Edit
              </DropdownMenuItem>
              {schedule.isActive ? (
                <DropdownMenuItem onClick={() => void onPause(schedule)}>
                  <Pause className="h-4 w-4" />
                  Pause
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => void onResume(schedule)}>
                  <Play className="h-4 w-4" />
                  Resume
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="bg-white/8" />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => void onDelete(schedule)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-3">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#9ca3af]">
              Next occurrence
            </p>
            <p className="mt-1 font-medium text-white">
              {formatTimestamp(schedule.nextOccurrenceDate)}
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-3">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#9ca3af]">
              Last generated
            </p>
            <p className="mt-1 font-medium text-white">
              {formatTimestamp(schedule.lastGeneratedDate)}
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-3">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#9ca3af]">
              Notes
            </p>
            <p className="mt-1 line-clamp-2 font-medium text-white">
              {schedule.notes?.trim() || "No notes"}
            </p>
          </div>
        </div>
      </div>
    </DashboardSurface>
  );
}

export function useRecurringTransactionsTabState({
  categories,
  categoriesLoading,
}: RecurringTransactionsTabDependencies): RecurringTransactionsTabState {
  const {
    recurring,
    loading,
    error,
    addRecurring,
    editRecurring,
    deleteRecurring,
    pauseRecurring,
    resumeRecurring,
    syncRecurring,
  } = useRecurringTransactions();
  const [showInactive, setShowInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] =
    useState<RecurringTransaction | null>(null);
  const [syncing, setSyncing] = useState(false);

  const overview = useMemo(
    () => calculateRecurringOverview(recurring),
    [recurring]
  );
  const visibleSchedules = useMemo(
    () => filterRecurringTransactions(recurring, { showInactive }),
    [recurring, showInactive]
  );

  const openCreateForm = () => {
    setEditingSchedule(null);
    setFormOpen(true);
  };

  const handleEdit = (schedule: RecurringTransaction) => {
    setEditingSchedule(schedule);
    setFormOpen(true);
  };

  const handleDelete = async (schedule: RecurringTransaction) => {
    if (!confirm(`Delete the recurring schedule "${schedule.name}"?`)) {
      return;
    }

    try {
      await deleteRecurring(schedule.id);
      toast.success("Recurring schedule deleted");
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to delete recurring schedule.";
      toast.error(message);
    }
  };

  const handlePause = async (schedule: RecurringTransaction) => {
    try {
      await pauseRecurring(schedule.id);
      toast.success(`Paused ${schedule.name}`);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to pause schedule.";
      toast.error(message);
    }
  };

  const handleResume = async (schedule: RecurringTransaction) => {
    try {
      await resumeRecurring(schedule.id);
      toast.success(`Resumed ${schedule.name}`);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to resume schedule.";
      toast.error(message);
    }
  };

  const handleFormSubmit = async (data: RecurringTransactionFormData) => {
    if (editingSchedule) {
      await editRecurring(editingSchedule.id, data);
      return;
    }

    await addRecurring(data);
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      const result = await syncRecurring(new Date());
      toast.success(
        `Synced ${result.scheduleCount} schedule${result.scheduleCount === 1 ? "" : "s"} and generated ${result.generatedCount} transaction${result.generatedCount === 1 ? "" : "s"}.`
      );
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to sync schedules.";
      toast.error(message);
    } finally {
      setSyncing(false);
    }
  };

  return {
    categories,
    categoriesLoading,
    editingSchedule,
    error,
    formOpen,
    loading,
    overview,
    recurring,
    showInactive,
    syncing,
    visibleSchedules,
    handleDelete,
    handleEdit,
    handleFormSubmit,
    handlePause,
    handleResume,
    handleSync,
    openCreateForm,
    setFormOpen,
    setShowInactive,
  };
}

interface RecurringTransactionsTabContentProps {
  state: RecurringTransactionsTabState;
}

export function RecurringTransactionsTabContent({
  state,
}: RecurringTransactionsTabContentProps) {
  if (state.loading || state.categoriesLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-xl border border-white/8 bg-white/[0.03]"
            />
          ))}
        </div>
        <div className="h-48 animate-pulse rounded-xl border border-white/8 bg-white/[0.03]" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-tour="recurring-tab">
      <DashboardToolbar className="lg:items-center">
        <DashboardSurface
          className="flex-row items-center gap-3 rounded-2xl"
          padding="sm"
          variant="soft"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-white">Show inactive</p>
            <p className="text-xs text-[#9ca3af]">
              Include paused schedules in the list.
            </p>
          </div>
          <Switch
            checked={state.showInactive}
            onCheckedChange={state.setShowInactive}
            aria-label="Show inactive schedules"
          />
        </DashboardSurface>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="dashboard-pill-subtle"
            onClick={() => void state.handleSync()}
            disabled={state.syncing}
          >
            {state.syncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCcw className="h-4 w-4" />
            )}
            Run sync now
          </Button>
          <Button onClick={state.openCreateForm} variant="dashboard-pill">
            <Plus className="h-4 w-4" />
            Add recurring
          </Button>
        </div>
      </DashboardToolbar>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <RecurringSummaryCard
          label="Active schedules"
          value={String(state.overview.activeCount)}
          description="Schedules currently generating transactions."
          icon={Repeat2}
        />
        <RecurringSummaryCard
          label="Paused schedules"
          value={String(state.overview.pausedCount)}
          description="Saved schedules that are temporarily disabled."
          icon={Pause}
        />
        <RecurringSummaryCard
          label="Due / overdue"
          value={`${state.overview.dueTodayCount} / ${state.overview.overdueCount}`}
          description="Due today first, overdue second."
          icon={CalendarClock}
        />
        <RecurringSummaryCard
          label="Monthly total"
          value={formatCurrencyAmount(state.overview.monthlyTotal, "USD")}
          description="Estimated monthly value across active schedules."
          icon={CircleDollarSign}
        />
      </div>

      {state.error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          {state.error.message}
        </div>
      )}

      <div className="space-y-3">
        <DashboardSectionHeader
          description={
            state.showInactive
              ? `${state.visibleSchedules.length} schedule${state.visibleSchedules.length === 1 ? "" : "s"} shown, including paused items.`
              : `${state.visibleSchedules.length} active schedule${state.visibleSchedules.length === 1 ? "" : "s"} shown.`
          }
          heading="Recurring schedules"
        />

        {state.recurring.length === 0 ? (
          <DashboardEmptyState
            description="Create repeating income or expense schedules to manage subscriptions, bills, payroll, and other recurring activity."
            icon={Repeat2}
            title="No recurring schedules yet"
            variant="soft"
          >
            <Button className="mt-4" onClick={state.openCreateForm} variant="dashboard-pill">
              <Plus className="h-4 w-4" />
              Add recurring
            </Button>
          </DashboardEmptyState>
        ) : state.visibleSchedules.length === 0 ? (
          <DashboardSurface padding="sm" variant="soft">
            <div className="px-4 py-10 text-center text-sm text-[#9ca3af]">
              No active schedules match the current view.
            </div>
          </DashboardSurface>
        ) : (
          <div className="space-y-3">
            {state.visibleSchedules.map((schedule) => (
              <RecurringScheduleRow
                key={schedule.id}
                schedule={schedule}
                onDelete={state.handleDelete}
                onEdit={state.handleEdit}
                onPause={state.handlePause}
                onResume={state.handleResume}
              />
            ))}
          </div>
        )}
      </div>

      <RecurringTransactionFormSheet
        open={state.formOpen}
        onOpenChange={state.setFormOpen}
        categories={state.categories}
        initialData={state.editingSchedule}
        onSubmit={state.handleFormSubmit}
      />
    </div>
  );
}

export function RecurringTransactionsTab() {
  const { categories, loading: categoriesLoading } = useCategories();
  const state = useRecurringTransactionsTabState({
    categories,
    categoriesLoading,
  });

  return <RecurringTransactionsTabContent state={state} />;
}
