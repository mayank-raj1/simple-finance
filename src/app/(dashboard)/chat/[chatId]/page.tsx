"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@/lib/hooks/useChat";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ChatPageProps {
  params: Promise<{ chatId: string }>;
}

export default function ChatPage({ params }: ChatPageProps) {
  const { chatId } = use(params);
  const router = useRouter();
  const {
    chats,
    messages,
    loading,
    sending,
    sendMessage,
    createChat,
    deleteChat,
  } = useChat(chatId);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleNewChat = async () => {
    try {
      const newChatId = await createChat();
      router.push(`/chat/${newChatId}`);
      setIsSidebarOpen(false);
    } catch (error) {
      toast.error("Failed to create new chat");
      console.error("Error creating chat:", error);
    }
  };

  const handleDeleteChat = async (chatIdToDelete: string) => {
    try {
      await deleteChat(chatIdToDelete);

      // If we're deleting the current chat, navigate to the chat page
      if (chatIdToDelete === chatId) {
        router.push("/chat");
      }

      toast.success("Chat deleted");
    } catch (error) {
      toast.error("Failed to delete chat");
      console.error("Error deleting chat:", error);
    }
  };

  const handleSendMessage = async (message: string) => {
    try {
      await sendMessage(chatId, message);
    } catch (error) {
      toast.error("Failed to send message");
      console.error("Error sending message:", error);
    }
  };

  // Find current chat for title
  const currentChat = chats.find((c) => c.id === chatId);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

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
              currentChatId={chatId}
              onSelectChat={(id) => {
                router.push(`/chat/${id}`);
                setIsSidebarOpen(false);
              }}
              onNewChat={handleNewChat}
              onDeleteChat={handleDeleteChat}
            />
          </SheetContent>
        </Sheet>
        <h1 className="text-lg font-semibold truncate">
          {currentChat?.title || "AI Assistant"}
        </h1>
      </div>

      {/* Main content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Sidebar - desktop only */}
        <div className="hidden h-full lg:block lg:w-80">
          <ChatSidebar
            chats={chats}
            currentChatId={chatId}
            onSelectChat={(id) => router.push(`/chat/${id}`)}
            onNewChat={handleNewChat}
            onDeleteChat={handleDeleteChat}
          />
        </div>

        {/* Chat window */}
        <div className="min-h-0 flex-1">
          <ChatWindow
            messages={messages}
            onSend={handleSendMessage}
            loading={sending}
            isEmpty={false}
          />
        </div>
      </div>
    </div>
  );
}
