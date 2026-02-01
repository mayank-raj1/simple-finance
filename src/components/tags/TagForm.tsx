"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TagFormData, PRESET_TAG_COLORS, Tag } from "@/lib/types/tag";
import { cn } from "@/lib/utils";

interface TagFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Tag;
  onSubmit: (data: TagFormData) => Promise<void>;
}

export function TagForm({
  open,
  onOpenChange,
  initialData,
  onSubmit,
}: TagFormProps) {
  const [formData, setFormData] = useState<TagFormData>({
    name: "",
    color: PRESET_TAG_COLORS[0],
  });
  const [loading, setLoading] = useState(false);

  // Reset form when opening or when initialData changes
  useEffect(() => {
    if (open) {
      if (initialData) {
        setFormData({
          name: initialData.name,
          color: initialData.color,
        });
      } else {
        setFormData({
          name: "",
          color: PRESET_TAG_COLORS[0],
        });
      }
    }
  }, [open, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      return;
    }

    setLoading(true);
    try {
      await onSubmit(formData);
      onOpenChange(false);
    } catch (error) {
      console.error("Failed to save tag:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {initialData ? "Edit Tag" : "Create Tag"}
            </DialogTitle>
            <DialogDescription>
              {initialData
                ? "Update the tag name and color."
                : "Add a new tag to organize your transactions."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Name Input */}
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="e.g., Vacation, Important, Work"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                autoFocus
                required
              />
            </div>

            {/* Color Picker */}
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_TAG_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, color }))
                    }
                    className={cn(
                      "h-8 w-8 rounded-full transition-all hover:scale-110",
                      formData.color === color
                        ? "ring-2 ring-offset-2 ring-primary scale-110"
                        : "hover:ring-2 hover:ring-offset-2 hover:ring-gray-300"
                    )}
                    style={{ backgroundColor: color }}
                    aria-label={`Color ${color}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !formData.name.trim()}>
              {loading ? "Saving..." : initialData ? "Save Changes" : "Create Tag"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
