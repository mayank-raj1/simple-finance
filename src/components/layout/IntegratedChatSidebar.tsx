'use client';

import { useEffect, useRef, useState } from 'react';
import { useLayout } from '@/contexts/LayoutContext';
import { useChat } from '@/lib/hooks/useChat';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { ChatInput } from '@/components/chat/ChatInput';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  MessageSquare,
  Plus,
  PanelRightClose,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function IntegratedChatSidebar() {
  const { rightSidebarOpen, toggleRightSidebar } = useLayout();
  const [currentChatId, setCurrentChatId] = useState<string | undefined>();
  const {
    chats,
    messages,
    loading,
    sending,
    sendMessage,
    createChat,
  } = useChat(currentChatId);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showChatList, setShowChatList] = useState(false);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending]);

  const currentChat = chats.find((c) => c.id === currentChatId);

  const handleNewChat = async () => {
    const newChatId = await createChat();
    if (newChatId) {
      setCurrentChatId(newChatId);
    }
    setShowChatList(false);
  };

  const handleSelectChat = (chatId: string) => {
    setCurrentChatId(chatId);
    setShowChatList(false);
  };

  const handleSend = async (message: string) => {
    if (currentChatId) {
      await sendMessage(currentChatId, message);
    }
  };

  if (!rightSidebarOpen) {
    return null;
  }

  return (
    <aside className="hidden lg:flex flex-col w-[360px] max-w-[400px] h-screen bg-container border-l border-tertiary shrink-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-tertiary shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-blue-600" />
          <DropdownMenu open={showChatList} onOpenChange={setShowChatList}>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1 text-sm font-medium text-primary hover:text-secondary transition-colors">
                {currentChat?.title || 'AI Assistant'}
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuItem onClick={handleNewChat}>
                <Plus className="h-4 w-4 mr-2" />
                New Chat
              </DropdownMenuItem>
              {chats.length > 0 && (
                <>
                  <div className="h-px bg-border my-1" />
                  <div className="max-h-48 overflow-y-auto">
                    {chats.map((chat) => (
                      <DropdownMenuItem
                        key={chat.id}
                        onClick={() => handleSelectChat(chat.id)}
                        className={cn(
                          currentChatId === chat.id && 'bg-accent'
                        )}
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        <span className="truncate">{chat.title}</span>
                      </DropdownMenuItem>
                    ))}
                  </div>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleNewChat}
            className="h-8 w-8 rounded-lg"
            title="New Chat"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleRightSidebar}
            className="h-8 w-8 rounded-lg"
            title="Close Chat"
          >
            <PanelRightClose className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto bg-surface">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-secondary" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-6 text-center">
            <div className="h-16 w-16 rounded-2xl bg-blue-900/50 flex items-center justify-center mb-4">
              <MessageSquare className="h-8 w-8 text-blue-400" />
            </div>
            <h3 className="text-lg font-medium text-primary mb-2">
              Hi there!
            </h3>
            <p className="text-sm text-secondary mb-6">
              I can help you understand your finances. Ask me about spending
              patterns, account balances, or budgeting tips!
            </p>
            <div className="space-y-2 w-full">
              <SuggestionButton
                onClick={() => handleSend("What's my net worth?")}
              >
                What&apos;s my net worth?
              </SuggestionButton>
              <SuggestionButton
                onClick={() => handleSend('How much did I spend this month?')}
              >
                How much did I spend this month?
              </SuggestionButton>
              <SuggestionButton
                onClick={() => handleSend('Summarize my finances')}
              >
                Summarize my finances
              </SuggestionButton>
            </div>
          </div>
        ) : (
          <div className="py-4 space-y-2">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}

            {/* Loading indicator */}
            {sending && (
              <div className="flex gap-3 px-4 py-3">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-900/50 flex items-center justify-center">
                  <Loader2 className="h-4 w-4 text-blue-400 animate-spin" />
                </div>
                <div className="flex flex-col">
                  <div className="rounded-lg px-4 py-3 bg-container-inset">
                    <div className="flex gap-1">
                      <div
                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: '0ms' }}
                      />
                      <div
                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: '150ms' }}
                      />
                      <div
                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: '300ms' }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-tertiary bg-container shrink-0">
        <ChatInput onSend={handleSend} disabled={sending || !currentChatId} />
      </div>
    </aside>
  );
}

function SuggestionButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full px-4 py-2 text-sm text-left text-primary bg-container hover:bg-container-hover rounded-lg border border-tertiary transition-colors"
    >
      {children}
    </button>
  );
}
