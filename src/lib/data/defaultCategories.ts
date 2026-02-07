import { Category, CategoryType } from "../types/category";

type DefaultCategory = Omit<Category, "id" | "createdAt" | "order"> & { type: CategoryType };

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Fixed Expenses
  { name: "Rent/Mortgage", color: "#3B82F6", icon: "home", classification: "expense", type: "fixed" },
  { name: "Utilities", color: "#06B6D4", icon: "lightbulb", classification: "expense", type: "fixed" },
  { name: "Insurance", color: "#0EA5E9", icon: "shield", classification: "expense", type: "fixed" },
  { name: "Subscriptions", color: "#A855F7", icon: "repeat", classification: "expense", type: "fixed" },
  { name: "Phone/Internet", color: "#6366F1", icon: "wifi", classification: "expense", type: "fixed" },

  // Variable Expenses
  { name: "Groceries", color: "#F97316", icon: "shopping-cart", classification: "expense", type: "variable" },
  { name: "Dining Out", color: "#EF4444", icon: "utensils", classification: "expense", type: "variable" },
  { name: "Transportation", color: "#8B5CF6", icon: "car", classification: "expense", type: "variable" },
  { name: "Shopping", color: "#EAB308", icon: "shopping-bag", classification: "expense", type: "variable" },
  { name: "Entertainment", color: "#EC4899", icon: "drama", classification: "expense", type: "variable" },
  { name: "Healthcare", color: "#14B8A6", icon: "heart-pulse", classification: "expense", type: "variable" },
  { name: "Personal Care", color: "#F43F5E", icon: "user", classification: "expense", type: "variable" },
  { name: "Education", color: "#6366F1", icon: "graduation-cap", classification: "expense", type: "variable" },
  { name: "Travel", color: "#2DD4BF", icon: "plane", classification: "expense", type: "variable" },
  { name: "Gifts & Donations", color: "#22D3EE", icon: "gift", classification: "expense", type: "variable" },

  // Financial Expenses
  { name: "Fees & Charges", color: "#64748B", icon: "receipt", classification: "expense", type: "financial" },
  { name: "Loan Payment", color: "#78716C", icon: "landmark", classification: "expense", type: "financial" },
  { name: "Savings Transfer", color: "#10B981", icon: "piggy-bank", classification: "expense", type: "financial" },
  { name: "Investment", color: "#059669", icon: "trending-up", classification: "expense", type: "financial" },

  // Income
  { name: "Salary", color: "#10B981", icon: "briefcase", classification: "income", type: "income" },
  { name: "Freelance", color: "#34D399", icon: "laptop", classification: "income", type: "income" },
  { name: "Investments", color: "#059669", icon: "trending-up", classification: "income", type: "income" },
  { name: "Refunds", color: "#6EE7B7", icon: "rotate-ccw", classification: "income", type: "income" },
  { name: "Other Income", color: "#A7F3D0", icon: "circle-dollar-sign", classification: "income", type: "income" },

  // Other
  { name: "Other", color: "#94A3B8", icon: "more-horizontal", classification: "expense", type: "other" },
];
