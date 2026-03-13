"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@/lib/hooks/useChat";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { toast } from "sonner";

export default function ChatPage() {
  const router = useRouter();
  const { chats, loading, createChat, deleteChat } = useChat();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // If there are chats, redirect to the most recent one
  useEffect(() => {
    if (!loading && chats.length > 0) {
      router.push(`/chat/${chats[0].id}`);
    }
  }, [loading, chats, router]);

  const handleNewChat = async () => {
    try {
      const chatId = await createChat();
      router.push(`/chat/${chatId}`);
      setIsSidebarOpen(false);
    } catch (error) {
      toast.error("Failed to create new chat");
      console.error("Error creating chat:", error);
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    try {
      await deleteChat(chatId);
      toast.success("Chat deleted");
    } catch (error) {
      toast.error("Failed to delete chat");
      console.error("Error deleting chat:", error);
    }
  };

  const handleSendFirstMessage = async (message: string) => {
    try {
      // Create a new chat with the first message as the title generator
      const chatId = await createChat(message);

      // Navigate to the new chat
      router.push(`/chat/${chatId}`);
    } catch (error) {
      toast.error("Failed to send message");
      console.error("Error sending message:", error);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-white/8 bg-black/20">
      {/* Mobile header */}
      <div className="flex items-center gap-2 border-b border-alpha-white-200 px-4 py-3 lg:hidden">
        <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-80">
            <ChatSidebar
              chats={chats}
              onSelectChat={(chatId) => {
                router.push(`/chat/${chatId}`);
                setIsSidebarOpen(false);
              }}
              onNewChat={handleNewChat}
              onDeleteChat={handleDeleteChat}
            />
          </SheetContent>
        </Sheet>
        <h1 className="text-lg font-semibold">AI Assistant</h1>
      </div>

      {/* Main content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Sidebar - desktop only */}
        <div className="hidden h-full lg:block lg:w-80">
          <ChatSidebar
            chats={chats}
            onSelectChat={(chatId) => router.push(`/chat/${chatId}`)}
            onNewChat={handleNewChat}
            onDeleteChat={handleDeleteChat}
          />
        </div>

        {/* Chat window */}
        <div className="min-h-0 flex-1">
          <ChatWindow
            messages={[]}
            onSend={handleSendFirstMessage}
            loading={false}
            isEmpty={true}
          />
        </div>
      </div>
    </div>
  );
}
