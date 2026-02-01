import { Timestamp } from "firebase/firestore";

export type CategoryClassification = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  parentId?: string; // For subcategories (max 2 levels)
  order: number;
  createdAt: Timestamp;
}

export interface CategoryFormData {
  name: string;
  color: string;
  icon: string;
  classification: CategoryClassification;
  parentId?: string;
}

// Default categories to seed for new users (based on Maybe's defaults)
export const DEFAULT_CATEGORIES: Omit<Category, "id" | "createdAt" | "order">[] = [
  // Income
  {
    name: "Income",
    color: "#10B981",
    icon: "circle-dollar-sign",
    classification: "income",
  },
  {
    name: "Salary",
    color: "#10B981",
    icon: "briefcase",
    classification: "income",
  },
  {
    name: "Freelance",
    color: "#10B981",
    icon: "laptop",
    classification: "income",
  },
  {
    name: "Investments",
    color: "#10B981",
    icon: "trending-up",
    classification: "income",
  },
  {
    name: "Refunds",
    color: "#10B981",
    icon: "rotate-ccw",
    classification: "income",
  },

  // Expenses
  {
    name: "Food & Drink",
    color: "#F97316",
    icon: "utensils",
    classification: "expense",
  },
  {
    name: "Shopping",
    color: "#EAB308",
    icon: "shopping-cart",
    classification: "expense",
  },
  {
    name: "Entertainment",
    color: "#EC4899",
    icon: "drama",
    classification: "expense",
  },
  {
    name: "Transportation",
    color: "#8B5CF6",
    icon: "car",
    classification: "expense",
  },
  {
    name: "Housing",
    color: "#3B82F6",
    icon: "home",
    classification: "expense",
  },
  {
    name: "Utilities",
    color: "#06B6D4",
    icon: "lightbulb",
    classification: "expense",
  },
  {
    name: "Healthcare",
    color: "#14B8A6",
    icon: "heart-pulse",
    classification: "expense",
  },
  {
    name: "Personal Care",
    color: "#F43F5E",
    icon: "user",
    classification: "expense",
  },
  {
    name: "Education",
    color: "#6366F1",
    icon: "graduation-cap",
    classification: "expense",
  },
  {
    name: "Subscriptions",
    color: "#A855F7",
    icon: "repeat",
    classification: "expense",
  },
  {
    name: "Gifts & Donations",
    color: "#22D3EE",
    icon: "gift",
    classification: "expense",
  },
  {
    name: "Travel",
    color: "#2DD4BF",
    icon: "plane",
    classification: "expense",
  },
  {
    name: "Fees & Charges",
    color: "#64748B",
    icon: "receipt",
    classification: "expense",
  },
  {
    name: "Other",
    color: "#94A3B8",
    icon: "more-horizontal",
    classification: "expense",
  },
];
