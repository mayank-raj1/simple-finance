import { Timestamp } from "firebase/firestore";

export type RuleConditionField =
  | "name"
  | "cleanedMerchant"
  | "amount"
  | "importSource"
  | "accountId";
export type RuleConditionOperator = "contains" | "equals" | "startsWith" | "endsWith" | "greaterThan" | "lessThan";

export interface RuleCondition {
  field: RuleConditionField;
  operator: RuleConditionOperator;
  value: string | number;
}

export type RuleActionType = "setCategory" | "addTag" | "exclude";

export interface RuleAction {
  type: RuleActionType;
  value: string; // categoryId, tagId, or "true" for exclude
}

export interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  conditions: RuleCondition[];
  conditionLogic: "AND" | "OR";
  actions: RuleAction[];
  order: number; // For priority
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RuleFormData {
  name: string;
  enabled: boolean;
  conditions: RuleCondition[];
  conditionLogic: "AND" | "OR";
  actions: RuleAction[];
}
