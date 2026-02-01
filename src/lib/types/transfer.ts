export interface TransferPair {
  id: string;
  transaction1Id: string;
  transaction2Id: string;
  amount: number; // Absolute amount in cents
  date: Date;
  fromAccountId: string;
  toAccountId: string;
  confidence: number; // 0-1
}
