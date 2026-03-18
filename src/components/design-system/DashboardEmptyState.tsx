import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardSurface } from "./DashboardSurface";

interface DashboardEmptyStateProps {
  action?: {
    href: string;
    label: string;
  };
  children?: ReactNode;
  className?: string;
  description: string;
  icon: LucideIcon;
  title: string;
  variant?: "default" | "soft";
}

export function DashboardEmptyState({
  action,
  children,
  className,
  description,
  icon,
  title,
  variant = "default",
}: DashboardEmptyStateProps) {
  return (
    <DashboardSurface className={className} padding="sm" variant={variant}>
      <EmptyState action={action} description={description} icon={icon} title={title}>
        {children}
      </EmptyState>
    </DashboardSurface>
  );
}
