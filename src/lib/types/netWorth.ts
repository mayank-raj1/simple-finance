import { Timestamp } from "firebase/firestore";

export interface NetWorthSnapshot {
  id: string;
  date: Timestamp;
  assets: number; // In cents
  liabilities: number; // In cents
  netWorth: number; // In cents
}

export interface NetWorthPoint {
  date: string; // ISO date string
  assets: number;
  liabilities: number;
  netWorth: number;
}
