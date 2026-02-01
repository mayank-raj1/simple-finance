import { Timestamp } from "firebase/firestore";

export interface Chat {
  id: string;
  title: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Timestamp;
}

export interface ChatFormData {
  title?: string;
}
