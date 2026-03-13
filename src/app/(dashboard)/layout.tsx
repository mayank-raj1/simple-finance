'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { LayoutProvider } from '@/contexts/LayoutContext';
import { IconNav } from '@/components/layout/IconNav';
import { IntegratedChatSidebar } from '@/components/layout/IntegratedChatSidebar';
import { MobileTopNav } from '@/components/layout/MobileTopNav';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { MobileSidebarOverlay } from '@/components/layout/MobileSidebarOverlay';
import { Button } from '@/components/ui/button';

function shouldHideMobileDock(pathname: string): boolean {
  if (pathname.startsWith('/chat')) {
    return true;
  }

  if (pathname === '/transactions/import' || pathname === '/transactions/new') {
    return true;
  }

  if (pathname.startsWith('/budget/edit')) {
    return true;
  }

  const transactionSegments = pathname.split('/').filter(Boolean);
  return (
    transactionSegments[0] === 'transactions' &&
    transactionSegments.length > 1 &&
    transactionSegments[1] !== 'import' &&
    transactionSegments[1] !== 'new'
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const hideMobileDock = shouldHideMobileDock(pathname);
  const isOverviewPage = pathname === '/';

  useEffect(() => {
    if (!loading && !user) {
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
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-surface">
        <h1 className="text-2xl font-bold text-danger">Access Denied</h1>
        <p>You are not logged in.</p>
        <Button onClick={() => router.push('/login')}>
          Go to Login
        </Button>
      </div>
    );
  }

  return (
    <LayoutProvider>
      <div className="flex min-h-dvh flex-col bg-surface lg:h-screen lg:flex-row lg:overflow-hidden">
        {/* Mobile Top Navigation */}
        <MobileTopNav />

        {/* Mobile Sidebar Overlay */}
        <MobileSidebarOverlay />

        {/* Desktop Icon Navigation - 84px */}
        <IconNav />

        {/* Main Content Area */}
        <main
          className={`flex-1 overflow-y-auto ${hideMobileDock ? 'pb-6' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]'} lg:pb-0`}
        >
          <div
            className={`mx-auto w-full px-4 pb-4 pt-[calc(env(safe-area-inset-top)+4.25rem)] sm:px-5 sm:pb-6 sm:pt-[calc(env(safe-area-inset-top)+4.5rem)] lg:px-10 lg:py-6 ${
              isOverviewPage ? 'max-w-none' : 'max-w-5xl'
            }`}
          >
            {children}
          </div>
        </main>

        {/* Desktop Chat Sidebar - 360px, collapsible */}
        <IntegratedChatSidebar />

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav hidden={hideMobileDock} />
      </div>
    </LayoutProvider>
  );
}
