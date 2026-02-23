"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Tag as TagIcon } from "lucide-react";
import { useTags } from "@/lib/hooks/useTags";
import { TagList } from "@/components/tags/TagList";
import { TagForm } from "@/components/tags/TagForm";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tag, TagFormData } from "@/lib/types/tag";
import { toast } from "sonner";

export default function TagsPage() {
  const { tags, loading, addTag, editTag, removeTag } = useTags();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  const handleAdd = () => {
    setEditingTag(null);
    setFormOpen(true);
  };

  const handleEdit = (tag: Tag) => {
    setEditingTag(tag);
    setFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this tag?")) return;

    try {
      await removeTag(id);
      toast.success("Tag deleted");
    } catch (error) {
      toast.error("Failed to delete tag");
    }
  };

  const handleSubmit = async (data: TagFormData) => {
    try {
      if (editingTag) {
        await editTag(editingTag.id, data);
        toast.success("Tag updated");
      } else {
        await addTag(data);
        toast.success("Tag created");
      }
    } catch (error) {
      toast.error("Failed to save tag");
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Tags"
          description="Organize and label your transactions"
        />
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tags"
        description="Organize and label your transactions"
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Your Tags</CardTitle>
            <CardDescription>
              Create tags to label and organize your transactions
            </CardDescription>
          </div>
          <Button size="sm" onClick={handleAdd}>
            <Plus className="mr-1 h-4 w-4" />
            Add Tag
          </Button>
        </CardHeader>
        <CardContent>
          {tags.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <TagIcon className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg font-medium mb-2">No tags yet</p>
              <p className="text-sm mb-4">
                Create your first tag to start organizing transactions
              </p>
              <Button onClick={handleAdd}>
                <Plus className="mr-2 h-4 w-4" />
                Create Tag
              </Button>
            </div>
          ) : (
            <TagList tags={tags} onEdit={handleEdit} onDelete={handleDelete} />
          )}
        </CardContent>
      </Card>

      {/* Tag Form Dialog */}
      <TagForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={editingTag || undefined}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
