import { Timestamp } from "firebase/firestore";

export type AccountType = "checking" | "savings" | "credit_card" | "cash";
export type AccountClassification = "asset" | "liability";
export type AccountStatus = "active" | "disabled";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  subtype?: string;
  balance: number; // Stored in cents (smallest unit)
  currency: string;
  classification: AccountClassification;
  status: AccountStatus;
  color: string;
  icon: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AccountFormData {
  name: string;
  type: AccountType;
  subtype?: string;
  balance: number;
  currency: string;
  color: string;
  icon: string;
}

// Account type metadata
export const ACCOUNT_TYPES: Record<
  AccountType,
  {
    label: string;
    classification: AccountClassification;
    icon: string;
    defaultColor: string;
  }
> = {
  checking: {
    label: "Checking",
    classification: "asset",
    icon: "wallet",
    defaultColor: "#3B82F6",
  },
  savings: {
    label: "Savings",
    classification: "asset",
    icon: "piggy-bank",
    defaultColor: "#10B981",
  },
  credit_card: {
    label: "Credit Card",
    classification: "liability",
    icon: "credit-card",
    defaultColor: "#EF4444",
  },
  cash: {
    label: "Cash",
    classification: "asset",
    icon: "banknote",
    defaultColor: "#F59E0B",
  },
};

// Helper to get classification from type
export function getAccountClassification(type: AccountType): AccountClassification {
  return ACCOUNT_TYPES[type].classification;
}
