"use client";

import { useState } from "react";
import { Tag } from "@/lib/types/tag";
import { TagBadge } from "./TagBadge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DARK_CARD_SURFACE,
  getAccessibleAccentStyles,
} from "@/lib/utils/colorContrast";

interface TagSelectProps {
  selectedTagIds: string[];
  onChange: (ids: string[]) => void;
  tags: Tag[];
}

export function TagSelect({ selectedTagIds, onChange, tags }: TagSelectProps) {
  const [selectValue, setSelectValue] = useState<string>("");

  // Get tags that are available to select (not already selected)
  const availableTags = tags.filter((tag) => !selectedTagIds.includes(tag.id));
  const selectedTags = tags.filter((tag) => selectedTagIds.includes(tag.id));

  const handleSelect = (tagId: string) => {
    if (!selectedTagIds.includes(tagId)) {
      onChange([...selectedTagIds, tagId]);
      setSelectValue(""); // Reset select after choosing
    }
  };

  const handleRemove = (tagId: string) => {
    onChange(selectedTagIds.filter((id) => id !== tagId));
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="tags">Tags (optional)</Label>
      <Select value={selectValue} onValueChange={handleSelect}>
        <SelectTrigger id="tags">
          <SelectValue placeholder="Add tags..." />
        </SelectTrigger>
        <SelectContent>
          {availableTags.length === 0 ? (
            <div className="px-2 py-3 text-sm text-muted-foreground text-center">
              {tags.length === 0
                ? "No tags available. Create tags first."
                : "All tags selected"}
            </div>
          ) : (
            availableTags.map((tag) => {
              const accent = getAccessibleAccentStyles(tag.color, DARK_CARD_SURFACE);

              return (
                <SelectItem key={tag.id} value={tag.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: accent.dotColor }}
                    />
                    {tag.name}
                  </span>
                </SelectItem>
              );
            })
          )}
        </SelectContent>
      </Select>

      {/* Selected Tags */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {selectedTags.map((tag) => (
            <TagBadge
              key={tag.id}
              tag={tag}
              size="md"
              onRemove={() => handleRemove(tag.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
