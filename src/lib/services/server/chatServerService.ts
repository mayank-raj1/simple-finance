import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";

function getChatsRef(userId: string) {
  return adminDb().collection("users").doc(userId).collection("chats");
}

function getMessagesRef(userId: string, chatId: string) {
  return getChatsRef(userId).doc(chatId).collection("messages");
}

export async function addChatMessageServer(
  userId: string,
  chatId: string,
  role: "user" | "assistant",
  content: string
): Promise<string> {
  const messageRef = await getMessagesRef(userId, chatId).add({
    role,
    content,
    createdAt: FieldValue.serverTimestamp(),
  });

  await getChatsRef(userId).doc(chatId).set(
    {
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return messageRef.id;
}
