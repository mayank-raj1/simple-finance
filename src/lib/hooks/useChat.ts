"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
} from "@/lib/firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import {
  getChats,
  getMessages,
  createChat as createChatService,
  deleteChat as deleteChatService,
} from "@/lib/services/chatService";
import { sendChatMessage, generateChatTitle } from "@/lib/services/chatAIService";
import { Chat, Message } from "@/lib/types/chat";

export function useChat(chatId?: string) {
  const { user } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Fetch all chats
  const fetchChats = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getChats(user.uid);
      setChats(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Initial fetch of chats
  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  // Real-time listener for messages in current chat
  useEffect(() => {
    if (!user || !chatId) {
      setMessages([]);
      return;
    }

    setMessagesLoading(true);

    const messagesRef = collection(
      getDb(),
      "users",
      user.uid,
      "chats",
      chatId,
      "messages"
    );
    const q = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const messagesData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Message[];
        setMessages(messagesData);
        setMessagesLoading(false);
      },
      (err) => {
        console.error("Error listening to messages:", err);
        setError(err as Error);
        setMessagesLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, chatId]);

  // Send a message
  const sendMessage = useCallback(
    async (chatIdToUse: string, message: string) => {
      if (!user) throw new Error("Not authenticated");

      try {
        setSending(true);
        setError(null);

        // Send message and get AI response
        await sendChatMessage(user.uid, chatIdToUse, message);

        // Refresh chats to update the timestamp
        await fetchChats();
      } catch (err) {
        setError(err as Error);
        throw err;
      } finally {
        setSending(false);
      }
    },
    [user, fetchChats]
  );

  // Create a new chat
  const createNewChat = useCallback(
    async (firstMessage?: string): Promise<string> => {
      if (!user) throw new Error("Not authenticated");

      try {
        setError(null);

        // Generate title if first message is provided
        let title = "New Chat";
        if (firstMessage) {
          title = await generateChatTitle(firstMessage);
        }

        // Create the chat
        const chatId = await createChatService(user.uid, title);

        // Refresh chats list
        await fetchChats();

        return chatId;
      } catch (err) {
        setError(err as Error);
        throw err;
      }
    },
    [user, fetchChats]
  );

  // Delete a chat
  const deleteChat = useCallback(
    async (chatIdToDelete: string) => {
      if (!user) throw new Error("Not authenticated");

      try {
        setError(null);
        await deleteChatService(user.uid, chatIdToDelete);
        await fetchChats();
      } catch (err) {
        setError(err as Error);
        throw err;
      }
    },
    [user, fetchChats]
  );

  return {
    chats,
    messages,
    loading,
    messagesLoading,
    sending,
    error,
    sendMessage,
    createChat: createNewChat,
    deleteChat,
    refetchChats: fetchChats,
  };
}
