'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface LayoutContextType {
  rightSidebarOpen: boolean;
  toggleRightSidebar: () => void;
  setRightSidebarOpen: (open: boolean) => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

const STORAGE_KEY = 'simple-finance-layout-prefs';

interface LayoutPreferences {
  rightSidebarOpen: boolean;
}

function getStoredPreferences(): LayoutPreferences {
  if (typeof window === 'undefined') {
    return { rightSidebarOpen: true };
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<LayoutPreferences>;
      return {
        rightSidebarOpen:
          typeof parsed.rightSidebarOpen === 'boolean' ? parsed.rightSidebarOpen : true,
      };
    }
  } catch {
    // Ignore errors
  }

  return { rightSidebarOpen: true };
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
  const [rightSidebarOpen, setRightSidebarOpenState] = useState(() => getStoredPreferences().rightSidebarOpen);

  useEffect(() => {
    storePreferences({ rightSidebarOpen });
  }, [rightSidebarOpen]);

  const toggleRightSidebar = useCallback(() => {
    setRightSidebarOpenState(prev => !prev);
  }, []);

  const setRightSidebarOpen = useCallback((open: boolean) => {
    setRightSidebarOpenState(open);
  }, []);

  const value: LayoutContextType = {
    rightSidebarOpen,
    toggleRightSidebar,
    setRightSidebarOpen,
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
