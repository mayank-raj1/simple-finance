"use client";

import { Label } from "@/components/ui/label";

interface IconPickerProps {
  value: string;
  onChange: (icon: string) => void;
}

const ICON_OPTIONS: Array<{ value: string; symbol: string; label: string }> = [
  { value: "home", symbol: "HM", label: "Home" },
  { value: "lightbulb", symbol: "UT", label: "Utilities" },
  { value: "shield", symbol: "IN", label: "Insurance" },
  { value: "repeat", symbol: "RC", label: "Recurring" },
  { value: "wifi", symbol: "NT", label: "Internet" },
  { value: "shopping-cart", symbol: "GR", label: "Groceries" },
  { value: "utensils", symbol: "DN", label: "Dining" },
  { value: "car", symbol: "TR", label: "Transport" },
  { value: "shopping-bag", symbol: "SH", label: "Shopping" },
  { value: "drama", symbol: "EN", label: "Entertainment" },
  { value: "heart-pulse", symbol: "HL", label: "Health" },
  { value: "user", symbol: "PE", label: "Personal" },
  { value: "graduation-cap", symbol: "ED", label: "Education" },
  { value: "plane", symbol: "TV", label: "Travel" },
  { value: "gift", symbol: "GF", label: "Gifts" },
  { value: "receipt", symbol: "FE", label: "Fees" },
  { value: "landmark", symbol: "LN", label: "Loans" },
  { value: "piggy-bank", symbol: "SV", label: "Savings" },
  { value: "trending-up", symbol: "IV", label: "Investments" },
  { value: "briefcase", symbol: "SL", label: "Salary" },
  { value: "laptop", symbol: "FR", label: "Freelance" },
  { value: "rotate-ccw", symbol: "RF", label: "Refunds" },
  { value: "circle-dollar-sign", symbol: "IN", label: "Income" },
  { value: "tag", symbol: "TG", label: "General" },
];

export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div className="space-y-2">
      <Label>Icon</Label>
      <div className="grid grid-cols-8 gap-2">
        {ICON_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`rounded-md border p-2 text-sm transition-colors ${
              value === option.value
                ? "border-primary bg-primary/10"
                : "border-border hover:bg-muted"
            }`}
            onClick={() => onChange(option.value)}
            title={option.label}
          >
            {option.symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
