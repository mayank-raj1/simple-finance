'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { LayoutProvider } from '@/contexts/LayoutContext';
import { IconNav } from '@/components/layout/IconNav';
import { AccountSidebar } from '@/components/layout/AccountSidebar';
import { IntegratedChatSidebar } from '@/components/layout/IntegratedChatSidebar';
import { MobileTopNav } from '@/components/layout/MobileTopNav';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { MobileSidebarOverlay } from '@/components/layout/MobileSidebarOverlay';
import { Button } from '@/components/ui/button';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    console.log("DashboardLayout: Checking auth", { loading, user: !!user });
    if (!loading && !user) {
      console.log("DashboardLayout: Redirecting to /login");
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (!user) {
    // Manual UI instead of redirect
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-surface">
        <h1 className="text-2xl font-bold text-red-600">Access Denied (Debug)</h1>
        <p>You are not logged in (User is null).</p>
        <Button onClick={() => router.push('/login')}>
          Go to Login
        </Button>
      </div>
    );
  }

  return (
    <LayoutProvider>
      <div className="flex flex-col lg:flex-row h-screen bg-surface overflow-hidden">
        {/* Mobile Top Navigation */}
        <MobileTopNav />

        {/* Mobile Sidebar Overlay */}
        <MobileSidebarOverlay />

        {/* Desktop Icon Navigation - 84px */}
        <IconNav />

        {/* Desktop Account Sidebar - 280px, collapsible */}
        <AccountSidebar />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">
          <div className="max-w-5xl mx-auto px-4 lg:px-10 py-6">
            {children}
          </div>
        </main>

        {/* Desktop Chat Sidebar - 360px, collapsible */}
        <IntegratedChatSidebar />

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav />
      </div>
    </LayoutProvider>
  );
}
