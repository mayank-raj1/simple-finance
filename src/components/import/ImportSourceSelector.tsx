"use client";

import { useState } from "react";
import { useImportSources } from "@/lib/hooks/useImportSources";
import { ImportSourceType } from "@/lib/types/income";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, CreditCard, SkipForward } from "lucide-react";

interface ImportSourceSelectorProps {
  onSelect: (sourceId: string | null, sourceName?: string) => void;
}

export function ImportSourceSelector({ onSelect }: ImportSourceSelectorProps) {
  const { sources, loading, addSource } = useImportSources();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ImportSourceType>("credit_card");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;

    setCreating(true);
    try {
      const id = await addSource({ name: newName.trim(), type: newType });
      onSelect(id, newName.trim());
    } catch {
      // Error handled by hook
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse h-20 bg-gray-800 rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Select Import Source</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-gray-400">
          Choose where this CSV came from, or skip to import without a source.
        </p>

        {/* Existing sources */}
        {sources.length > 0 && (
          <div className="space-y-2">
            {sources.map((source) => (
              <button
                key={source.id}
                onClick={() => onSelect(source.id, source.name)}
                className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-700 hover:border-gray-500 hover:bg-gray-800/50 transition-colors text-left"
              >
                <div
                  className="h-8 w-8 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: source.color + "20" }}
                >
                  <CreditCard className="h-4 w-4" style={{ color: source.color }} />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-sm">{source.name}</p>
                  <p className="text-xs text-gray-500 capitalize">{source.type.replace("_", " ")}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Create new */}
        {showCreate ? (
          <div className="space-y-3 p-3 border border-gray-700 rounded-lg">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                placeholder="e.g., Chase Visa"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                }}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={newType}
                onValueChange={(v) => setNewType(v as ImportSourceType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="credit_card">Credit Card</SelectItem>
                  <SelectItem value="debit">Debit Card / Bank</SelectItem>
                  <SelectItem value="manual">Manual / Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleCreate} disabled={creating || !newName.trim()}>
                {creating ? "Creating..." : "Create & Select"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create New Source
          </Button>
        )}

        {/* Skip */}
        <Button
          variant="ghost"
          className="w-full text-gray-400"
          onClick={() => onSelect(null)}
        >
          <SkipForward className="mr-2 h-4 w-4" />
          Skip — Import without source
        </Button>
      </CardContent>
    </Card>
  );
}
