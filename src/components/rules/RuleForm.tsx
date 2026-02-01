"use client";

import { useState, useEffect } from "react";
import { Rule, RuleFormData, RuleCondition, RuleAction } from "@/lib/types/rule";
import { Category } from "@/lib/types/category";
import { Tag } from "@/lib/types/tag";
import { Account } from "@/lib/types/account";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ConditionRow } from "./ConditionRow";
import { ActionRow } from "./ActionRow";
import { Plus } from "lucide-react";

interface RuleFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule?: Rule;
  categories: Category[];
  tags: Tag[];
  accounts: Account[];
  onSubmit: (data: RuleFormData) => Promise<void>;
}

export function RuleForm({
  open,
  onOpenChange,
  rule,
  categories,
  tags,
  accounts,
  onSubmit,
}: RuleFormProps) {
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [conditionLogic, setConditionLogic] = useState<"AND" | "OR">("AND");
  const [conditions, setConditions] = useState<RuleCondition[]>([
    { field: "name", operator: "contains", value: "" },
  ]);
  const [actions, setActions] = useState<RuleAction[]>([
    { type: "setCategory", value: "" },
  ]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (rule) {
      setName(rule.name);
      setEnabled(rule.enabled);
      setConditionLogic(rule.conditionLogic);
      setConditions(rule.conditions);
      setActions(rule.actions);
    } else {
      // Reset form for new rule
      setName("");
      setEnabled(true);
      setConditionLogic("AND");
      setConditions([{ field: "name", operator: "contains", value: "" }]);
      setActions([{ type: "setCategory", value: "" }]);
    }
  }, [rule, open]);

  const handleConditionChange = (index: number, condition: RuleCondition) => {
    const newConditions = [...conditions];
    newConditions[index] = condition;
    setConditions(newConditions);
  };

  const handleConditionRemove = (index: number) => {
    if (conditions.length > 1) {
      setConditions(conditions.filter((_, i) => i !== index));
    }
  };

  const handleAddCondition = () => {
    setConditions([...conditions, { field: "name", operator: "contains", value: "" }]);
  };

  const handleActionChange = (index: number, action: RuleAction) => {
    const newActions = [...actions];
    newActions[index] = action;
    setActions(newActions);
  };

  const handleActionRemove = (index: number) => {
    if (actions.length > 1) {
      setActions(actions.filter((_, i) => i !== index));
    }
  };

  const handleAddAction = () => {
    setActions([...actions, { type: "setCategory", value: "" }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate
    if (!name.trim()) return;
    if (conditions.length === 0) return;
    if (actions.length === 0) return;

    try {
      setLoading(true);
      await onSubmit({
        name: name.trim(),
        enabled,
        conditionLogic,
        conditions,
        actions,
      });
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving rule:", error);
    } finally {
      setLoading(false);
    }
  };

  const generatePreview = () => {
    if (conditions.length === 0 || actions.length === 0) return "";

    const conditionText = conditions
      .map((c) => {
        const fieldName = c.field === "name" ? "name" : c.field === "amount" ? "amount" : "account";
        const operatorText = c.operator;
        const valueText = c.field === "amount"
          ? `$${((c.value as number) / 100).toFixed(2)}`
          : c.field === "accountId"
            ? accounts.find(a => a.id === c.value)?.name || c.value
            : c.value;
        return `${fieldName} ${operatorText} "${valueText}"`;
      })
      .join(` ${conditionLogic} `);

    const actionText = actions
      .map((a) => {
        if (a.type === "setCategory") {
          const category = categories.find((c) => c.id === a.value);
          return `set category to "${category?.name || "?"}"`;
        } else if (a.type === "addTag") {
          const tag = tags.find((t) => t.id === a.value);
          return `add tag "${tag?.name || "?"}"`;
        } else {
          return "exclude from reports";
        }
      })
      .join(", ");

    return `When ${conditionText}, ${actionText}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{rule ? "Edit Rule" : "Create Rule"}</DialogTitle>
          <DialogDescription>
            Define conditions and actions to automatically categorize transactions
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name and Enabled */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Rule Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Categorize Coffee Shops"
                required
              />
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="enabled"
                checked={enabled}
                onCheckedChange={setEnabled}
              />
              <Label htmlFor="enabled" className="cursor-pointer">
                Enable this rule
              </Label>
            </div>
          </div>

          {/* Conditions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Conditions</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Match</span>
                <Button
                  type="button"
                  variant={conditionLogic === "AND" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setConditionLogic("AND")}
                  className="h-7 px-2"
                >
                  ALL
                </Button>
                <Button
                  type="button"
                  variant={conditionLogic === "OR" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setConditionLogic("OR")}
                  className="h-7 px-2"
                >
                  ANY
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {conditions.map((condition, index) => (
                <ConditionRow
                  key={index}
                  condition={condition}
                  index={index}
                  accounts={accounts}
                  onChange={handleConditionChange}
                  onRemove={handleConditionRemove}
                />
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCondition}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Condition
            </Button>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            <Label>Actions</Label>
            <div className="space-y-2">
              {actions.map((action, index) => (
                <ActionRow
                  key={index}
                  action={action}
                  index={index}
                  categories={categories}
                  tags={tags}
                  onChange={handleActionChange}
                  onRemove={handleActionRemove}
                />
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddAction}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Action
            </Button>
          </div>

          {/* Preview */}
          <div className="rounded-lg bg-surface-inset p-4">
            <p className="text-sm font-medium mb-1">Preview</p>
            <p className="text-sm text-muted-foreground italic">
              {generatePreview() || "Configure conditions and actions to see preview"}
            </p>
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
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : rule ? "Save Changes" : "Create Rule"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
