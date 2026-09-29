import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  orderBy,
  serverTimestamp,
  writeBatch,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Chat, Message } from "../types/chat";

// Get the chats collection reference for a user
function getChatsRef(userId: string) {
  return collection(getDb(), "users", userId, "chats");
}

// Get the messages collection reference for a chat
function getMessagesRef(userId: string, chatId: string) {
  return collection(getDb(), "users", userId, "chats", chatId, "messages");
}

// Get all chats for a user, ordered by updatedAt desc
export async function getChats(userId: string): Promise<Chat[]> {
  const chatsRef = getChatsRef(userId);
  const q = query(chatsRef, orderBy("updatedAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Chat[];
}

// Get a single chat
export async function getChat(
  userId: string,
  chatId: string
): Promise<Chat | null> {
  const chatRef = doc(getDb(), "users", userId, "chats", chatId);
  const snapshot = await getDoc(chatRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Chat;
}

// Get all messages for a chat, ordered by createdAt asc
export async function getMessages(
  userId: string,
  chatId: string
): Promise<Message[]> {
  const messagesRef = getMessagesRef(userId, chatId);
  const q = query(messagesRef, orderBy("createdAt", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Message[];
}

// Create a new chat
export async function createChat(
  userId: string,
  title: string = "New Chat"
): Promise<string> {
  const chatsRef = getChatsRef(userId);

  const docRef = await addDoc(chatsRef, {
    title,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// Add a message to a chat
export async function addMessage(
  userId: string,
  chatId: string,
  role: "user" | "assistant",
  content: string
): Promise<string> {
  const messagesRef = getMessagesRef(userId, chatId);
  const chatRef = doc(getDb(), "users", userId, "chats", chatId);

  // Add the message
  const messageRef = await addDoc(messagesRef, {
    role,
    content,
    createdAt: serverTimestamp(),
  });

  // Update the chat's updatedAt timestamp
  await updateDoc(chatRef, {
    updatedAt: serverTimestamp(),
  });

  return messageRef.id;
}

// Delete a chat and all its messages
export async function deleteChat(
  userId: string,
  chatId: string
): Promise<void> {
  const db = getDb();
  const batch = writeBatch(db);

  // Get all messages
  const messagesRef = getMessagesRef(userId, chatId);
  const messagesSnapshot = await getDocs(messagesRef);

  // Add all message deletions to batch
  messagesSnapshot.docs.forEach((doc) => {
    batch.delete(doc.ref);
  });

  // Add chat deletion to batch
  const chatRef = doc(db, "users", userId, "chats", chatId);
  batch.delete(chatRef);

  // Commit all deletions
  await batch.commit();
}

// Update chat title
export async function updateChatTitle(
  userId: string,
  chatId: string,
  title: string
): Promise<void> {
  const chatRef = doc(getDb(), "users", userId, "chats", chatId);

  await updateDoc(chatRef, {
    title,
    updatedAt: serverTimestamp(),
  });
}
