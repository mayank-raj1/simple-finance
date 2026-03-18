import { Timestamp } from "firebase/firestore";
import { IncomingMessageSettings } from "@/lib/types/incomingMessage";

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  currency: string;
  dateFormat: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  onboardedAt?: Timestamp;
  incomingMessageSettings?: IncomingMessageSettings;
}

export interface UserSettings {
  currency: string;
  dateFormat: string;
}

export const SUPPORTED_CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "\u20AC", name: "Euro" },
  { code: "GBP", symbol: "\u00A3", name: "British Pound" },
  { code: "INR", symbol: "\u20B9", name: "Indian Rupee" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "JPY", symbol: "\u00A5", name: "Japanese Yen" },
] as const;

export const DATE_FORMATS = [
  { value: "MM/dd/yyyy", label: "MM/DD/YYYY" },
  { value: "dd/MM/yyyy", label: "DD/MM/YYYY" },
  { value: "yyyy-MM-dd", label: "YYYY-MM-DD" },
] as const;
