import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const dashboardSurfaceVariants = cva("flex flex-col", {
  variants: {
    padding: {
      none: "p-0",
      sm: "p-3 sm:p-4",
      md: "p-4 sm:p-5",
      lg: "p-5 sm:p-6",
    },
    variant: {
      default: "dashboard-surface",
      metric: "dashboard-surface-metric",
      soft: "dashboard-surface-soft",
    },
  },
  defaultVariants: {
    padding: "md",
    variant: "default",
  },
});

interface DashboardSurfaceProps
  extends React.ComponentProps<"div">,
    VariantProps<typeof dashboardSurfaceVariants> {
  asChild?: boolean;
}

export function DashboardSurface({
  asChild = false,
  className,
  padding,
  variant,
  ...props
}: DashboardSurfaceProps) {
  const Comp = asChild ? Slot : "div";

  return (
    <Comp
      data-slot="dashboard-surface"
      className={cn(dashboardSurfaceVariants({ padding, variant }), className)}
      {...props}
    />
  );
}

interface DashboardSectionHeaderProps extends React.ComponentProps<"div"> {
  action?: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  heading?: React.ReactNode;
}

export function DashboardSectionHeader({
  action,
  className,
  description,
  eyebrow,
  heading,
  ...props
}: DashboardSectionHeaderProps) {
  return (
    <div
      data-slot="dashboard-section-header"
      className={cn("flex items-start justify-between gap-4", className)}
      {...props}
    >
      <div className="min-w-0">
        {eyebrow ? <p className="dashboard-eyebrow">{eyebrow}</p> : null}
        {heading ? (
          <h2 className={cn("font-semibold tracking-tight text-white", eyebrow ? "mt-2 text-base" : "text-sm")}>
            {heading}
          </h2>
        ) : null}
        {description ? (
          <p className="mt-1.5 text-xs leading-5 dashboard-text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
