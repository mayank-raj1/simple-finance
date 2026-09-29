import { ComponentProps } from "react";
import { cn } from "@/lib/utils";

interface DashboardTableProps extends ComponentProps<"table"> {
  containerClassName?: string;
}

export function DashboardTable({
  children,
  className,
  containerClassName,
  ...props
}: DashboardTableProps) {
  return (
    <div className={cn("overflow-x-auto", containerClassName)}>
      <table className={cn("w-full text-left text-xs sm:text-sm", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function DashboardTableHeadRow({
  className,
  ...props
}: ComponentProps<"tr">) {
  return <tr className={cn("dashboard-divider dashboard-table-head border-b", className)} {...props} />;
}

interface DashboardTableSectionRowProps extends ComponentProps<"td"> {
  colSpan: number;
}

export function DashboardTableSectionRow({
  children,
  className,
  colSpan,
  ...props
}: DashboardTableSectionRowProps) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className={cn("dashboard-table-section px-3 py-2 sm:px-4", className)}
        {...props}
      >
        {children}
      </td>
    </tr>
  );
}
