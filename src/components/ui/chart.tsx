"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";
import type {
  NameType,
  Payload,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";
import { cn } from "@/lib/utils";

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode;
    color?: string;
    icon?: React.ComponentType;
  }
>;

type ChartContextValue = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextValue | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);

  if (!context) {
    throw new Error("useChart must be used inside a <ChartContainer />");
  }

  return context;
}

function getPayloadConfig(
  config: ChartConfig,
  item: Payload<ValueType, NameType>
): ChartConfig[string] | undefined {
  const dataKey =
    typeof item.dataKey === "string"
      ? item.dataKey
      : typeof item.name === "string"
        ? item.name
        : undefined;

  return dataKey ? config[dataKey] : undefined;
}

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    config: ChartConfig;
    children: React.ComponentProps<
      typeof RechartsPrimitive.ResponsiveContainer
    >["children"];
  }
>(({ id, className, children, config, style, ...props }, ref) => {
  const fallbackId = React.useId().replace(/:/g, "");
  const chartId = id ?? `chart-${fallbackId}`;

  const chartStyle = React.useMemo(() => {
    return Object.entries(config).reduce((styles, [key, value]) => {
      if (value.color) {
        styles[`--color-${key}`] = value.color;
      }

      return styles;
    }, {} as Record<string, string>);
  }, [config]);

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        ref={ref}
        data-chart={chartId}
        data-slot="chart"
        className={cn(
          "flex w-full items-center justify-center overflow-hidden rounded-[24px] text-xs",
          "[&_.recharts-cartesian-grid_line]:stroke-white/6",
          "[&_.recharts-curve.recharts-tooltip-cursor]:stroke-white/15",
          "[&_.recharts-reference-line-line]:stroke-white/15",
          "[&_.recharts-layer]:outline-none",
          "[&_.recharts-wrapper]:outline-none",
          "[&_.recharts-wrapper]:ring-0",
          "[&_.recharts-surface]:outline-none",
          "[&_.recharts-surface]:ring-0",
          "[&_.recharts-surface:focus]:outline-none",
          "[&_.recharts-surface:focus-visible]:outline-none",
          className
        )}
        style={{ ...(chartStyle as React.CSSProperties), ...style }}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = "ChartContainer";

const ChartTooltip = RechartsPrimitive.Tooltip;

interface ChartTooltipContentProps
  extends React.ComponentProps<"div"> {
  active?: boolean;
  payload?: ReadonlyArray<Payload<ValueType, NameType>>;
  label?: string | number;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: "dot" | "line";
  labelFormatter?: (
    label: string | number | undefined,
    payload: ReadonlyArray<Payload<ValueType, NameType>>
  ) => React.ReactNode;
  payloadSorter?: (
    payload: ReadonlyArray<Payload<ValueType, NameType>>
  ) => Array<Payload<ValueType, NameType>>;
  formatter?: (
    value: ValueType,
    name: NameType,
    item: Payload<ValueType, NameType>,
    index: number,
    payload: ReadonlyArray<Payload<ValueType, NameType>>
  ) => React.ReactNode;
}

function ChartTooltipContent({
  active,
  payload,
  label,
  className,
  hideLabel = false,
  hideIndicator = false,
  indicator = "dot",
  labelFormatter,
  payloadSorter,
  formatter,
}: ChartTooltipContentProps) {
  const { config } = useChart();

  if (!active || !payload?.length) {
    return null;
  }

  const visiblePayload = (payloadSorter ? payloadSorter(payload) : payload).filter(
    (item) => item.value !== null && item.value !== undefined && item.hide !== true
  );

  if (visiblePayload.length === 0) {
    return null;
  }

  const renderedLabel = hideLabel
    ? null
    : labelFormatter
      ? labelFormatter(label, visiblePayload)
      : label;

  return (
    <div
      className={cn(
        "grid min-w-[180px] gap-2 rounded-xl border border-white/10 bg-[#0b0d10]/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur-xl",
        className
      )}
    >
      {renderedLabel ? (
        <div className="font-medium tracking-[0.02em] text-white">
          {renderedLabel}
        </div>
      ) : null}
      <div className="grid gap-1.5">
        {visiblePayload.map((item, index) => {
          const itemConfig = getPayloadConfig(config, item);
          const indicatorColor =
            item.color ??
            (typeof item.payload?.fill === "string" ? item.payload.fill : undefined) ??
            itemConfig?.color ??
            "currentColor";
          const formattedValue = formatter
            ? formatter(
                item.value as ValueType,
                item.name as NameType,
                item,
                index,
                visiblePayload
              )
            : item.value;

          return (
            <div
              key={`${String(item.dataKey ?? item.name ?? index)}-${index}`}
              className="flex items-center justify-between gap-4"
            >
              <div className="flex min-w-0 items-center gap-2">
                {!hideIndicator ? (
                  indicator === "line" ? (
                    <span
                      className="h-2.5 w-1 rounded-full"
                      style={{ backgroundColor: indicatorColor }}
                    />
                  ) : (
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: indicatorColor }}
                    />
                  )
                ) : null}
                <span className="truncate text-[#9ca3af]">
                  {itemConfig?.label ?? item.name}
                </span>
              </div>
              <span className="font-semibold tabular-nums text-white">
                {formattedValue}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
