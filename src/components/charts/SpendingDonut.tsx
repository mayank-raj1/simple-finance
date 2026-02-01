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

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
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
        <Legend
          formatter={(value, entry) => {
            const payload = entry?.payload as DataPoint | undefined;
            const itemValue = payload?.value ?? 0;
            return (
              <span className="text-sm">
                {value} ({((itemValue / total) * 100).toFixed(0)}%)
              </span>
            );
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
