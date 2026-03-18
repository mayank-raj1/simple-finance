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
        <div className="absolute right-0 top-0 h-20 w-20 translate-x-6 -translate-y-6 rounded-full bg-white/[0.04] blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] dashboard-text-muted">{label}</p>
            <p className={cn("mt-2 text-2xl font-semibold tracking-tight text-white", valueClassName)}>
              {value}
            </p>
            <p className="mt-1 text-sm dashboard-text-muted">{description}</p>
          </div>
          {Icon ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-[#d4d4d8]">
              <Icon className="h-5 w-5" />
            </div>
          ) : null}
        </div>
      </div>
    </DashboardSurface>
  );
}
