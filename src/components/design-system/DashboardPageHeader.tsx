import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface DashboardPageHeaderProps {
  actions?: ReactNode;
  className?: string;
  description?: string;
  leading?: ReactNode;
  title: string;
}

export function DashboardPageHeader({
  actions,
  className,
  description,
  leading,
  title,
}: DashboardPageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-3">
        {leading}
        <div className="min-w-0">
          <h1 className="dashboard-display text-3xl leading-none text-white sm:text-4xl">{title}</h1>
          {description && (
            <p className="mt-1.5 text-xs dashboard-text-muted sm:text-sm">{description}</p>
          )}
        </div>
      </div>
      {actions ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">{actions}</div>
      ) : null}
    </div>
  );
}
