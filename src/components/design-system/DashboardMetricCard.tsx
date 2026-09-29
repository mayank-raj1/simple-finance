import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { DashboardSurface } from "./DashboardSurface";

interface DashboardMetricCardProps {
  className?: string;
  description: string;
  icon?: LucideIcon;
  label: string;
  value: string;
  valueClassName?: string;
}

export function DashboardMetricCard({
  className,
  description,
  icon: Icon,
  label,
  value,
  valueClassName,
}: DashboardMetricCardProps) {
  return (
    <DashboardSurface className={cn("overflow-hidden", className)} padding="sm" variant="metric">
      <div className="relative">
        <div className="absolute right-0 top-0 h-16 w-16 translate-x-5 -translate-y-5 rounded-full bg-[color:var(--dashboard-accent)]/10 blur-2xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] dashboard-text-muted">{label}</p>
            <p className={cn("dashboard-metric-value mt-1.5 text-[2rem] leading-none text-white", valueClassName)}>
              {value}
            </p>
            <p className="mt-1 text-xs dashboard-text-muted">{description}</p>
          </div>
          {Icon ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-[#d4d4d8]">
              <Icon className="h-4 w-4" />
            </div>
          ) : null}
        </div>
      </div>
    </DashboardSurface>
  );
}
