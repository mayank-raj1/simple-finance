import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface DashboardToolbarProps {
  children?: ReactNode;
  className?: string;
}

export function DashboardToolbar({ children, className }: DashboardToolbarProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      {children}
    </div>
  );
}
