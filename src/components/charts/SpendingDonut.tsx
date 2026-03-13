"use client";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { formatMoney } from "@/lib/utils/money";

interface DataPoint {
  name: string;
  value: number;
  color: string;
  [key: string]: string | number;
}

interface SpendingDonutProps {
  data: Array<{ name: string; value: number; color: string }>;
  currency?: string;
}

export function SpendingDonut({ data, currency = "USD" }: SpendingDonutProps) {
  if (data.length === 0) {
    return (
      <div className="h-[300px] flex items-center justify-center text-muted-foreground">
        No spending data
      </div>
    );
  }

  const total = data.reduce((sum, item) => sum + item.value, 0);

  // Transform data to include index signature for Recharts compatibility
  const chartData: DataPoint[] = data.map(item => ({
    ...item,
    name: item.name,
    value: item.value,
    color: item.color,
  }));

  const renderLegend = () => (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      {chartData.map((item) => (
        <div
          key={item.name}
          className="flex items-center gap-2 rounded-full border border-white/8 bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground"
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <span className="max-w-[120px] truncate text-primary sm:max-w-none">
            {item.name}
          </span>
          <span>
            {((item.value / total) * 100).toFixed(0)}%
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={50}
          outerRadius={88}
          paddingAngle={2}
          dataKey="value"
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => formatMoney(Number(value), currency)}
          contentStyle={{
            backgroundColor: "hsl(var(--background))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "8px",
          }}
        />
        <Legend verticalAlign="bottom" align="center" content={renderLegend} />
      </PieChart>
    </ResponsiveContainer>
  );
}
