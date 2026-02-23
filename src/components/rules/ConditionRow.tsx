"use client";

import { RuleCondition, RuleConditionField, RuleConditionOperator } from "@/lib/types/rule";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface ConditionRowProps {
  condition: RuleCondition;
  index: number;
  onChange: (index: number, condition: RuleCondition) => void;
  onRemove: (index: number) => void;
}

const FIELD_OPTIONS: { value: RuleConditionField; label: string }[] = [
  { value: "name", label: "Transaction Name" },
  { value: "cleanedMerchant", label: "Cleaned Merchant" },
  { value: "importSource", label: "Import Source" },
  { value: "accountId", label: "Import Source (Legacy)" },
  { value: "amount", label: "Amount" },
];

const TEXT_OPERATORS: { value: RuleConditionOperator; label: string }[] = [
  { value: "contains", label: "contains" },
  { value: "equals", label: "equals" },
  { value: "startsWith", label: "starts with" },
  { value: "endsWith", label: "ends with" },
];

const NUMBER_OPERATORS: { value: RuleConditionOperator; label: string }[] = [
  { value: "equals", label: "equals" },
  { value: "greaterThan", label: "greater than" },
  { value: "lessThan", label: "less than" },
];

export function ConditionRow({ condition, index, onChange, onRemove }: ConditionRowProps) {
  const getOperators = () => {
    switch (condition.field) {
      case "name":
      case "cleanedMerchant":
      case "importSource":
      case "accountId":
        return TEXT_OPERATORS;
      case "amount":
        return NUMBER_OPERATORS;
      default:
        return TEXT_OPERATORS;
    }
  };

  const operators = getOperators();
  const selectedOperator = operators.some((operator) => operator.value === condition.operator)
    ? condition.operator
    : operators[0].value;

  const handleFieldChange = (field: RuleConditionField) => {
    const newOperators = field === "amount" ? NUMBER_OPERATORS : TEXT_OPERATORS;
    onChange(index, {
      field,
      operator: newOperators[0].value,
      value: field === "amount" ? 0 : "",
    });
  };

  const handleOperatorChange = (operator: string) => {
    onChange(index, { ...condition, operator: operator as RuleConditionOperator });
  };

  const handleValueChange = (value: string) => {
    if (condition.field === "amount") {
      // Convert dollars to cents
      const dollars = parseFloat(value) || 0;
      onChange(index, { ...condition, value: Math.round(dollars * 100) });
    } else {
      onChange(index, { ...condition, value });
    }
  };

  const displayValue = condition.field === "amount"
    ? ((condition.value as number) / 100).toString()
    : (condition.value as string);

  return (
    <div className="flex items-center gap-2">
      <Select value={condition.field} onValueChange={handleFieldChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FIELD_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={selectedOperator} onValueChange={handleOperatorChange}>
        <SelectTrigger className="w-[150px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((operator) => (
            <SelectItem key={operator.value} value={operator.value}>
              {operator.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type={condition.field === "amount" ? "number" : "text"}
        value={displayValue}
        onChange={(e) => handleValueChange(e.target.value)}
        placeholder={condition.field === "amount" ? "0.00" : "Value"}
        className="flex-1"
        step={condition.field === "amount" ? "0.01" : undefined}
      />

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(index)}
        className="shrink-0"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
