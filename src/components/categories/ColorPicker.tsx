"use client";

import { Label } from "@/components/ui/label";

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
}

const COLOR_OPTIONS = [
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
  "#14B8A6",
  "#6366F1",
  "#64748B",
  "#22C55E",
];

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="space-y-2">
      <Label>Color</Label>
      <div className="grid grid-cols-6 gap-2">
        {COLOR_OPTIONS.map((color) => (
          <button
            key={color}
            type="button"
            className={`h-8 w-8 rounded-full border transition-transform ${
              value === color
                ? "ring-2 ring-primary ring-offset-2 scale-110"
                : "border-transparent"
            }`}
            style={{ backgroundColor: color }}
            onClick={() => onChange(color)}
            aria-label={`Choose ${color}`}
          />
        ))}
      </div>
    </div>
  );
}
