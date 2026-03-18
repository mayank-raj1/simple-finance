'use client';

import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

interface CircularTriggerButtonProps
  extends ComponentPropsWithoutRef<"button"> {
  size?: "mobile" | "desktop";
}

const sizeClasses: Record<NonNullable<CircularTriggerButtonProps["size"]>, string> = {
  mobile: "h-10 w-10",
  desktop: "h-12 w-12",
};

export const CircularTriggerButton = forwardRef<
  HTMLButtonElement,
  CircularTriggerButtonProps
>(function CircularTriggerButton(
  {
    className,
    size = "mobile",
    type = "button",
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
});
