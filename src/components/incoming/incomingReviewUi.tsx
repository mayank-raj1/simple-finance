import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  type IncomingReviewStatus,
  getIncomingReviewStatusLabel,
} from "./incomingReviewPresentation";

export function getIncomingReviewCategoryName(
  categories: Category[],
  categoryId: string | null | undefined
): string {
  return categories.find((category) => category.id === categoryId)?.name || "No category";
}

export function getIncomingReviewStatusBadgeClassName(
  status: IncomingReviewStatus
): string {
  switch (status) {
    case "ready":
      return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
    case "review":
      return "border-amber-400/20 bg-amber-500/10 text-amber-100";
    case "fix":
      return "border-red-400/20 bg-red-500/10 text-red-100";
    default: {
      const exhaustiveStatus: never = status;
      throw new Error(`Unhandled incoming review status: ${exhaustiveStatus}`);
    }
  }
}

export function getIncomingReviewIssueClassName(severity: "error" | "warning"): string {
  return severity === "error"
    ? "border-red-400/20 bg-red-500/10 text-red-100"
    : "border-amber-400/20 bg-amber-500/10 text-amber-100";
}

export function formatIncomingReviewAmount(
  item: Pick<IncomingMessageReviewItem, "amount" | "type">
): string {
  const base = formatMoney(Math.abs(item.amount), "USD");
  return item.type === "income" ? `+${base}` : base;
}

export function IncomingReviewStatusBadge({
  status,
  className,
}: {
  status: IncomingReviewStatus;
  className?: string;
}) {
  const variant =
    status === "ready"
      ? "dashboard-positive"
      : status === "review"
        ? "dashboard-warning"
        : "dashboard-critical";

  return (
    <Badge variant={variant} className={className}>
      {getIncomingReviewStatusLabel(status)}
    </Badge>
  );
}

export function IncomingReviewTypeBadge({
  type,
  className,
}: {
  type: IncomingMessageReviewItem["type"];
  className?: string;
}) {
  return (
    <Badge
      variant="dashboard-neutral"
      className={cn(
        type === "income" ? "text-emerald-200" : "text-slate-200",
        className
      )}
    >
      {type === "income" ? "Income" : "Expense"}
    </Badge>
  );
}

export function IncomingReviewCategoryLabel({
  color,
  name,
  className,
}: {
  color?: string | null;
  name: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-slate-400", className)}>
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color || "#94A3B8" }}
      />
      <span className="truncate">{name}</span>
    </span>
  );
}
