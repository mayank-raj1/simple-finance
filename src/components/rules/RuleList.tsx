"use client";

import { Rule } from "@/lib/types/rule";
import { Category } from "@/lib/types/category";
import { Tag } from "@/lib/types/tag";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Edit2, Trash2, MoveVertical } from "lucide-react";

interface RuleListProps {
  rules: Rule[];
  categories: Category[];
  tags: Tag[];
  matchCounts?: Record<string, number>;
  onEdit: (rule: Rule) => void;
  onDelete: (ruleId: string) => void;
  onToggle: (ruleId: string, enabled: boolean) => void;
}

export function RuleList({
  rules,
  categories,
  tags,
  matchCounts = {},
  onEdit,
  onDelete,
  onToggle,
}: RuleListProps) {
  if (rules.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-surface-inset p-3 mb-4">
            <MoveVertical className="h-6 w-6 text-slate-400" />
          </div>
          <h3 className="font-semibold text-lg mb-1">No rules yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Create your first rule to automatically categorize and tag transactions
          </p>
        </CardContent>
      </Card>
    );
  }

  const getConditionSummary = (rule: Rule) => {
    if (rule.conditions.length === 0) return "No conditions";

    const firstCondition = rule.conditions[0];
    const fieldName =
      firstCondition.field === "name"
        ? "name"
        : firstCondition.field === "cleanedMerchant"
          ? "cleaned merchant"
          : firstCondition.field === "importSource"
            ? "import source"
        : "amount";

    const valueText =
      firstCondition.field === "amount"
        ? `$${((firstCondition.value as number) / 100).toFixed(2)}`
        : firstCondition.value;

    let summary = `${fieldName} ${firstCondition.operator} "${valueText}"`;

    if (rule.conditions.length > 1) {
      summary += ` ${rule.conditionLogic} ${rule.conditions.length - 1} more`;
    }

    return summary;
  };

  const getActionSummary = (rule: Rule) => {
    if (rule.actions.length === 0) return "No actions";

    const actionSummaries = rule.actions.map((action) => {
      if (action.type === "setCategory") {
        const category = categories.find((c) => c.id === action.value);
        return category ? category.name : "Unknown category";
      } else if (action.type === "addTag") {
        const tag = tags.find((t) => t.id === action.value);
        return tag ? tag.name : "Unknown tag";
      } else {
        return "Exclude";
      }
    });

    return actionSummaries.join(", ");
  };

  return (
    <div className="space-y-3">
      {rules.map((rule) => (
        <Card key={rule.id}>
          <CardContent className="p-4">
            <div className="flex items-start gap-4">
              {/* Toggle */}
              <Switch
                checked={rule.enabled}
                onCheckedChange={(enabled) => onToggle(rule.id, enabled)}
                className="mt-1"
              />

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-base">{rule.name}</h3>
                  <div className="flex items-center gap-1">
                    <span className="mr-2 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                      Matches {matchCounts[rule.id] || 0}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onEdit(rule)}
                      className="h-8 w-8"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(rule.id)}
                      className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Condition Summary */}
                <div className="text-sm text-muted-foreground mb-1">
                  <span className="font-medium">When:</span> {getConditionSummary(rule)}
                </div>

                {/* Action Summary */}
                <div className="text-sm">
                  <span className="font-medium text-primary">→</span>{" "}
                  <span className="text-muted-foreground">{getActionSummary(rule)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
