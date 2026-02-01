'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface LayoutContextType {
  // Desktop sidebar states
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;

  // Mobile sidebar state
  mobileSidebarOpen: boolean;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;

  // Mobile chat state
  mobileChatOpen: boolean;
  openMobileChat: () => void;
  closeMobileChat: () => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

const STORAGE_KEY = 'simple-finance-layout-prefs';

interface LayoutPreferences {
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
}

function getStoredPreferences(): LayoutPreferences {
  if (typeof window === 'undefined') {
    return { leftSidebarOpen: true, rightSidebarOpen: true };
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore errors
  }

  return { leftSidebarOpen: true, rightSidebarOpen: true };
}

function storePreferences(prefs: LayoutPreferences): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore errors
  }
}

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  // Initialize with default values, will be updated from localStorage on mount
  const [leftSidebarOpen, setLeftSidebarOpenState] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpenState] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Load preferences from localStorage on mount
  useEffect(() => {
    const prefs = getStoredPreferences();
    setLeftSidebarOpenState(prefs.leftSidebarOpen);
    setRightSidebarOpenState(prefs.rightSidebarOpen);
    setMounted(true);
  }, []);

  // Save preferences to localStorage when they change
  useEffect(() => {
    if (mounted) {
      storePreferences({ leftSidebarOpen, rightSidebarOpen });
    }
  }, [leftSidebarOpen, rightSidebarOpen, mounted]);

  const toggleLeftSidebar = useCallback(() => {
    setLeftSidebarOpenState(prev => !prev);
  }, []);

  const toggleRightSidebar = useCallback(() => {
    setRightSidebarOpenState(prev => !prev);
  }, []);

  const setLeftSidebarOpen = useCallback((open: boolean) => {
    setLeftSidebarOpenState(open);
  }, []);

  const setRightSidebarOpen = useCallback((open: boolean) => {
    setRightSidebarOpenState(open);
  }, []);

  const openMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(true);
    // Close chat if open
    setMobileChatOpen(false);
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const openMobileChat = useCallback(() => {
    setMobileChatOpen(true);
    // Close sidebar if open
    setMobileSidebarOpen(false);
  }, []);

  const closeMobileChat = useCallback(() => {
    setMobileChatOpen(false);
  }, []);

  // Close mobile overlays on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSidebarOpen(false);
        setMobileChatOpen(false);
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const value: LayoutContextType = {
    leftSidebarOpen,
    rightSidebarOpen,
    toggleLeftSidebar,
    toggleRightSidebar,
    setLeftSidebarOpen,
    setRightSidebarOpen,
    mobileSidebarOpen,
    openMobileSidebar,
    closeMobileSidebar,
    mobileChatOpen,
    openMobileChat,
    closeMobileChat,
  };

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayout() {
  const context = useContext(LayoutContext);
  if (context === undefined) {
    throw new Error('useLayout must be used within a LayoutProvider');
  }
  return context;
}
