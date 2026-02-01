"use client";

import { Chat } from "@/lib/types/chat";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/EmptyState";

interface ChatSidebarProps {
  chats: Chat[];
  currentChatId?: string;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
}

export function ChatSidebar({
  chats,
  currentChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}: ChatSidebarProps) {
  return (
    <div className="flex flex-col h-full bg-gray-900 border-r border-alpha-white-200">
      {/* Header with New Chat button */}
      <div className="p-4 border-b border-alpha-white-200">
        <Button onClick={onNewChat} className="w-full">
          <Plus className="mr-2 h-4 w-4" />
          New Chat
        </Button>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto p-2">
        {chats.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={MessageSquare}
              title="No chats yet"
              description="Start a new chat to ask questions about your finances"
            />
          </div>
        ) : (
          <div className="space-y-1">
            {chats.map((chat) => (
              <div
                key={chat.id}
                className={cn(
                  "group relative flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors",
                  currentChatId === chat.id
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-gray-800"
                )}
                onClick={() => onSelectChat(chat.id)}
              >
                <MessageSquare className="h-4 w-4 flex-shrink-0" />
                <span className="flex-1 truncate text-sm font-medium">
                  {chat.title}
                </span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className={cn(
                    "opacity-0 group-hover:opacity-100 transition-opacity",
                    currentChatId === chat.id && "text-primary-foreground hover:text-primary-foreground"
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteChat(chat.id);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
