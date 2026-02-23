import { Timestamp } from "firebase/firestore";
import { z } from "zod";

export const merchantMappingSourceSchema = z.enum([
  "memory",
  "ai",
  "user_override",
  "fallback",
]);
export type MerchantMappingSource = z.infer<typeof merchantMappingSourceSchema>;

const timestampLikeSchema = z.custom<Timestamp>(
  (value) => value instanceof Timestamp || (typeof value === "object" && value !== null),
  "Expected Firestore Timestamp"
);

export const merchantMappingSchema = z.object({
  id: z.string().min(1),
  rawPattern: z.string().min(1),
  cleanedName: z.string().min(1),
  category: z.string().nullable(),
  subcategory: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  source: merchantMappingSourceSchema,
  useCount: z.number().nonnegative(),
  lastUsed: timestampLikeSchema,
  createdAt: timestampLikeSchema,
  updatedAt: timestampLikeSchema,
});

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

export const merchantMappingInputSchema = z.object({
  rawPattern: z.string().min(1),
  cleanedName: z.string().min(1),
  category: z.string().nullable().optional(),
  subcategory: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1),
  source: merchantMappingSourceSchema,
});

export interface MerchantMappingInput {
  rawPattern: string;
  cleanedName: string;
  category?: string | null;
  subcategory?: string | null;
  confidence: number;
  source: MerchantMappingSource;
}
