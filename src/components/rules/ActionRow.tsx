"use client";

import { RuleAction, RuleActionType } from "@/lib/types/rule";
import { Category } from "@/lib/types/category";
import { Tag } from "@/lib/types/tag";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface ActionRowProps {
  action: RuleAction;
  index: number;
  categories: Category[];
  tags: Tag[];
  onChange: (index: number, action: RuleAction) => void;
  onRemove: (index: number) => void;
}

const ACTION_OPTIONS: { value: RuleActionType; label: string }[] = [
  { value: "setCategory", label: "Set Category" },
  { value: "addTag", label: "Add Tag" },
  { value: "exclude", label: "Exclude from Reports" },
];

export function ActionRow({ action, index, categories, tags, onChange, onRemove }: ActionRowProps) {
  const handleTypeChange = (type: RuleActionType) => {
    onChange(index, {
      type,
      value: type === "exclude" ? "true" : "",
    });
  };

  const handleValueChange = (value: string) => {
    onChange(index, { ...action, value });
  };

  return (
    <div className="flex items-center gap-2">
      <Select value={action.type} onValueChange={handleTypeChange}>
        <SelectTrigger className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ACTION_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {action.type === "setCategory" && (
        <Select value={action.value} onValueChange={handleValueChange}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  {category.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {action.type === "addTag" && (
        <Select value={action.value} onValueChange={handleValueChange}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select tag" />
          </SelectTrigger>
          <SelectContent>
            {tags.map((tag) => (
              <SelectItem key={tag.id} value={tag.id}>
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {action.type === "exclude" && (
        <div className="flex-1 text-sm text-muted-foreground px-3 py-2">
          Transactions will be excluded from totals and reports
        </div>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(index)}
        className="shrink-0"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
