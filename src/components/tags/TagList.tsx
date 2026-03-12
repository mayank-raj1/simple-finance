"use client";

import { Tag } from "@/lib/types/tag";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DARK_CARD_SURFACE,
  getAccessibleAccentStyles,
} from "@/lib/utils/colorContrast";

interface TagListProps {
  tags: Tag[];
  onEdit?: (tag: Tag) => void;
  onDelete?: (id: string) => void;
}

export function TagList({ tags, onEdit, onDelete }: TagListProps) {
  if (tags.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        No tags yet
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {tags.map((tag) => {
        const accent = getAccessibleAccentStyles(tag.color, DARK_CARD_SURFACE);

        return (
          <div
            key={tag.id}
            className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full border"
                style={{
                  backgroundColor: accent.backgroundColor,
                  borderColor: accent.borderColor,
                }}
              >
                <div
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: accent.dotColor }}
                />
              </div>
              <span className="font-medium">{tag.name}</span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(tag)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete(tag.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      })}
    </div>
  );
}
