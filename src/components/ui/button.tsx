import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // Default shadcn variants - dark mode friendly
        default: "bg-[color:var(--dashboard-accent)] text-[#10100f] hover:bg-[#f4f1eb] rounded-lg shadow-[0_0_0_1px_rgba(255,255,255,0.08)]",
        destructive:
          "bg-[color:var(--dashboard-negative)] text-white hover:bg-[#ef7667] rounded-lg",
        outline:
          "border border-white/12 bg-white/[0.035] text-white hover:bg-white/[0.08] rounded-lg",
        secondary:
          "bg-white/[0.055] text-white hover:bg-white/[0.10] rounded-lg",
        ghost:
          "text-white hover:bg-white/[0.07] rounded-lg",
        link: "text-blue-500 underline-offset-4 hover:underline",

        // Maybe-style variants - dark mode friendly
        "maybe-primary": "bg-[color:var(--dashboard-accent)] text-[#10100f] hover:bg-[#f4f1eb] rounded-lg",
        "maybe-secondary": "bg-white/[0.055] text-[#E7E7E7] hover:bg-white/[0.10] rounded-lg",
        "maybe-destructive": "bg-[color:var(--dashboard-negative)] text-white hover:bg-[#ef7667] rounded-lg",
        "maybe-ghost": "text-white bg-transparent hover:bg-white/[0.07] rounded-lg",
        "maybe-outline": "text-white border border-white/12 bg-white/[0.025] hover:bg-white/[0.08] rounded-lg",
        "dashboard-pill":
          "dashboard-pill h-9 rounded-lg border border-transparent px-3.5 text-sm font-medium text-white hover:border-white/[0.16] hover:bg-white/[0.09] active:scale-[0.96]",
        "dashboard-pill-subtle":
          "dashboard-pill-subtle h-9 rounded-lg border border-transparent px-3.5 text-sm font-medium text-slate-200 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white active:scale-[0.96]",
        "dashboard-pill-icon":
          "dashboard-pill-subtle size-9 rounded-lg border border-transparent p-0 text-slate-200 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white active:scale-[0.96]",
      },
      size: {
        default: "h-9 px-3.5 py-2 has-[>svg]:px-3",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-4",
        xl: "h-11 px-8 text-base",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
        // Maybe-style sizes
        "maybe-sm": "h-8 px-3 py-1.5 text-sm rounded-md",
        "maybe-md": "h-9 px-4 py-2 text-sm rounded-lg",
        "maybe-lg": "h-10 px-5 py-2.5 text-base rounded-xl",
        "maybe-icon-sm": "w-8 h-8 rounded-md",
        "maybe-icon-md": "w-9 h-9 rounded-lg",
        "maybe-icon-lg": "w-10 h-10 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
