import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const cardVariants = cva(
  "flex flex-col",
  {
    variants: {
      variant: {
        default: "rounded-xl bg-container shadow-border-xs py-6 gap-6",
        summary: "rounded-xl bg-container shadow-border-xs p-4",
        flat: "bg-transparent",
        inset: "rounded-xl bg-container-inset p-4",
        dashboard: "overflow-hidden dashboard-surface",
        "dashboard-soft": "overflow-hidden dashboard-surface-soft",
        "dashboard-metric": "overflow-hidden dashboard-surface-metric",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

interface CardProps
  extends React.ComponentProps<"div">,
  VariantProps<typeof cardVariants> { }

function Card({ className, variant, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold text-primary", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-secondary text-sm text-gray-400", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

// Summary Card - for displaying single metrics/values (matching maybe's summary card)
interface SummaryCardProps extends React.ComponentProps<"div"> {
  title: string
  value: React.ReactNode
  trend?: React.ReactNode
}

function SummaryCard({ title, value, trend, className, ...props }: SummaryCardProps) {
  return (
    <div
      className={cn(
        "bg-container rounded-xl shadow-border-xs p-4",
        className
      )}
      {...props}
    >
      <h4 className="text-gray-400 text-sm mb-1">{title}</h4>
      <p className="text-xl font-semibold text-primary">{value}</p>
      {trend && <div className="mt-1">{trend}</div>}
    </div>
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  SummaryCard,
  cardVariants,
}
