import { Rule, RuleCondition } from "@/lib/types/rule";

export interface RuleEvaluationInput {
  name: string;
  cleanedMerchant?: string;
  amount: number;
  importSource?: string;
  accountId?: string;
}

function getFieldValue(
  transaction: RuleEvaluationInput,
  field: RuleCondition["field"]
): string | number | undefined {
  if (field === "accountId") {
    return transaction.accountId || transaction.importSource;
  }
  if (field === "importSource") {
    return transaction.importSource || transaction.accountId;
  }
  return transaction[field];
}

export function evaluateCondition(
  transaction: RuleEvaluationInput,
  condition: RuleCondition
): boolean {
  const { field, operator, value } = condition;
  const fieldValue = getFieldValue(transaction, field);

  if (fieldValue === undefined) return false;

  switch (operator) {
    case "contains":
      return String(fieldValue).toLowerCase().includes(String(value).toLowerCase());
    case "equals":
      return String(fieldValue).toLowerCase() === String(value).toLowerCase();
    case "startsWith":
      return String(fieldValue).toLowerCase().startsWith(String(value).toLowerCase());
    case "endsWith":
      return String(fieldValue).toLowerCase().endsWith(String(value).toLowerCase());
    case "greaterThan":
      return Number(fieldValue) > Number(value);
    case "lessThan":
      return Number(fieldValue) < Number(value);
    default:
      return false;
  }
}

export function evaluateRule(
  transaction: RuleEvaluationInput,
  rule: Rule
): boolean {
  if (!rule.enabled) return false;

  const results = rule.conditions.map(c => evaluateCondition(transaction, c));

  if (rule.conditionLogic === "AND") {
    return results.every(r => r);
  } else {
    return results.some(r => r);
  }
}

export function applyRules(
  transaction: RuleEvaluationInput,
  rules: Rule[]
): { categoryId?: string; tagIds?: string[]; excluded?: boolean } {
  const result: { categoryId?: string; tagIds: string[]; excluded?: boolean } = { tagIds: [] };

  // Rules are already ordered by priority
  for (const rule of rules) {
    if (evaluateRule(transaction, rule)) {
      for (const action of rule.actions) {
        switch (action.type) {
          case "setCategory":
            if (!result.categoryId) result.categoryId = action.value;
            break;
          case "addTag":
            if (!result.tagIds.includes(action.value)) result.tagIds.push(action.value);
            break;
          case "exclude":
            result.excluded = true;
            break;
        }
      }
    }
  }

  return result;
}
