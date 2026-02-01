import { Timestamp } from "firebase/firestore";

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TagFormData {
  name: string;
  color: string;
}

export const PRESET_TAG_COLORS: string[] = [
  "#EF4444", // red
  "#F97316", // orange
  "#EAB308", // yellow
  "#22C55E", // green
  "#14B8A6", // teal
  "#3B82F6", // blue
  "#8B5CF6", // violet
  "#EC4899", // pink
  "#6B7280", // gray
  "#000000", // black
];
