"use client";

import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface TagBadgeProps {
  tag?: {
    name: string;
    color: string;
  };
  name?: string;
  color?: string;
  size?: "sm" | "md";
  onRemove?: () => void;
}

export function TagBadge({
  tag,
  name: propName,
  color: propColor,
  size = "md",
  onRemove,
}: TagBadgeProps) {
  const name = tag?.name || propName || "";
  const color = tag?.color || propColor || "#6B7280";

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5",
        size === "sm" ? "text-xs py-0" : "text-sm py-0.5"
      )}
      style={{
        borderColor: color,
        backgroundColor: `${color}10`,
        color: color,
      }}
    >
      <span
        className={cn(
          "rounded-full",
          size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2"
        )}
        style={{ backgroundColor: color }}
      />
      {name}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 hover:bg-black/10 rounded-full p-0.5 transition-colors"
        >
          <X className={cn(size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3")} />
        </button>
      )}
    </Badge>
  );
}
