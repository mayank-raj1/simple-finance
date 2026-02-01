"use client";

import { useEffect, useRef } from "react";
import { Message } from "@/lib/types/chat";
import { ChatMessage } from "./ChatMessage";
import { ChatInput } from "./ChatInput";
import { EmptyState } from "@/components/shared/EmptyState";
import { MessageSquare, Loader2 } from "lucide-react";

interface ChatWindowProps {
  messages: Message[];
  onSend: (message: string) => void;
  loading?: boolean;
  isEmpty?: boolean;
}

export function ChatWindow({
  messages,
  onSend,
  loading = false,
  isEmpty = false,
}: ChatWindowProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading]);

  return (
    <div className="flex flex-col h-full">
      {/* Messages area */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto bg-gray-900"
      >
        {isEmpty && messages.length === 0 ? (
          <div className="flex items-center justify-center h-full p-8">
            <EmptyState
              icon={MessageSquare}
              title="Start a conversation"
              description="Ask me anything about your finances - spending patterns, account balances, budgeting tips, and more!"
            />
          </div>
        ) : (
          <div className="py-4 space-y-2">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}

            {/* Loading indicator */}
            {loading && (
              <div className="flex gap-3 px-4 py-3">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Loader2 className="h-4 w-4 text-primary animate-spin" />
                </div>
                <div className="flex flex-col">
                  <div className="rounded-lg px-4 py-3 bg-gray-800">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <ChatInput onSend={onSend} disabled={loading} />
    </div>
  );
}
