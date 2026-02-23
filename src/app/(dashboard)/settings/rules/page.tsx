"use client";

import { useEffect, useState } from "react";
import { useRules } from "@/lib/hooks/useRules";
import { useCategories } from "@/lib/hooks/useCategories";
import { useTags } from "@/lib/hooks/useTags";
import { useAuth } from "@/contexts/AuthContext";
import { Rule, RuleFormData } from "@/lib/types/rule";
import { Button } from "@/components/ui/button";
import { RuleList } from "@/components/rules/RuleList";
import { RuleForm } from "@/components/rules/RuleForm";
import { getTransactions } from "@/lib/services/transactionService";
import { evaluateRule } from "@/lib/utils/ruleEngine";
import { Plus } from "lucide-react";
import { toast } from "sonner";

export default function RulesPage() {
  const { rules, loading: rulesLoading, addRule, editRule, removeRule, toggleRuleEnabled } = useRules();
  const { categories, loading: categoriesLoading } = useCategories();
  const { tags, loading: tagsLoading } = useTags();
  const { user } = useAuth();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<Rule | undefined>(undefined);
  const [matchCounts, setMatchCounts] = useState<Record<string, number>>({});

  const loading = rulesLoading || categoriesLoading || tagsLoading;

  useEffect(() => {
    async function loadMatchCounts() {
      if (!user || rules.length === 0) {
        setMatchCounts({});
        return;
      }

      try {
        const transactions = await getTransactions(user.uid, undefined, 500);
        const counts: Record<string, number> = {};

        for (const rule of rules) {
          counts[rule.id] = transactions.reduce((count, transaction) => {
            const matched = evaluateRule(
              {
                name: transaction.name,
                cleanedMerchant: transaction.cleanedMerchant,
                amount: transaction.amount,
                importSource: transaction.importSourceName || transaction.importSourceId,
                accountId: transaction.importSourceId,
              },
              rule
            );
            return matched ? count + 1 : count;
          }, 0);
        }

        setMatchCounts(counts);
      } catch (error) {
        console.error("Failed to calculate rule match counts", error);
      }
    }

    loadMatchCounts();
  }, [rules, user]);

  const handleCreate = () => {
    setEditingRule(undefined);
    setIsFormOpen(true);
  };

  const handleEdit = (rule: Rule) => {
    setEditingRule(rule);
    setIsFormOpen(true);
  };

  const handleDelete = async (ruleId: string) => {
    if (!confirm("Are you sure you want to delete this rule?")) return;

    try {
      await removeRule(ruleId);
      toast.success("Rule deleted successfully");
    } catch (error) {
      console.error("Error deleting rule:", error);
      toast.error("Failed to delete rule");
    }
  };

  const handleToggle = async (ruleId: string, enabled: boolean) => {
    try {
      await toggleRuleEnabled(ruleId, enabled);
      toast.success(enabled ? "Rule enabled" : "Rule disabled");
    } catch (error) {
      console.error("Error toggling rule:", error);
      toast.error("Failed to update rule");
    }
  };

  const handleSubmit = async (data: RuleFormData) => {
    try {
      if (editingRule) {
        await editRule(editingRule.id, data);
        toast.success("Rule updated successfully");
      } else {
        await addRule(data);
        toast.success("Rule created successfully");
      }
    } catch (error) {
      console.error("Error saving rule:", error);
      toast.error("Failed to save rule");
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 w-48 bg-gray-800 rounded mb-2" />
          <div className="h-4 w-96 bg-gray-800 rounded mb-6" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-gray-800 rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Rules</h1>
          <p className="text-gray-400 mt-2">
            Automatically categorize and tag transactions based on conditions
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Create Rule
        </Button>
      </div>

      {/* Rules List */}
      <RuleList
        rules={rules}
        categories={categories}
        tags={tags}
        matchCounts={matchCounts}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onToggle={handleToggle}
      />

      {/* Rule Form Dialog */}
      <RuleForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        rule={editingRule}
        categories={categories}
        tags={tags}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
