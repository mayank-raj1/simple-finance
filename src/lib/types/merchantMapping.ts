import { Timestamp } from "firebase/firestore";

export type MerchantMappingSource = "memory" | "ai" | "user" | "fallback";

export interface MerchantMapping {
  id: string;
  rawPattern: string;
  cleanedName: string;
  category: string | null;
  subcategory: string | null;
  confidence: number; // 0..1
  source: MerchantMappingSource;
  useCount: number;
  lastUsed: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MerchantMappingInput {
  rawPattern: string;
  cleanedName: string;
  category?: string | null;
  subcategory?: string | null;
  confidence: number;
  source: MerchantMappingSource;
}
