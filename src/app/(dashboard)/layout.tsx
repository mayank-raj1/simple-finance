'use client';

import { useEffect, type CSSProperties } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { IncomingReviewStatusProvider } from '@/contexts/IncomingReviewStatusContext';
import { LayoutProvider } from '@/contexts/LayoutContext';
import { getDashboardShellPolicy } from '@/lib/navigation';
import { DashboardFloatingNav } from '@/components/layout/DashboardFloatingNav';
import { DashboardOverflowMenu } from '@/components/layout/DashboardOverflowMenu';
import { IntegratedChatSidebar } from '@/components/layout/IntegratedChatSidebar';
import { Button } from '@/components/ui/button';
import { DemoBar } from '@/components/demo/DemoBar';
import { isDemoMode } from '@/lib/demo/config';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const shellPolicy = getDashboardShellPolicy(pathname);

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
    <IncomingReviewStatusProvider userId={user.uid}>
      <LayoutProvider>
        <div
          className="flex min-h-dvh flex-col bg-surface lg:h-screen lg:flex-row lg:overflow-hidden"
          style={
            {
              '--dashboard-shell-bottom-offset-mobile': shellPolicy.showMobileFloatingNav
                ? 'calc(env(safe-area-inset-bottom) + 7rem)'
                : '0px',
              '--dashboard-shell-bottom-offset-desktop': shellPolicy.showDesktopFloatingNav
                ? '7.5rem'
                : '0px',
            } as CSSProperties
          }
        >
          {shellPolicy.showMobileOverflowFallback ? (
            <div className="fixed right-4 top-[calc(env(safe-area-inset-top)+16px)] z-[75] lg:hidden">
              <DashboardOverflowMenu compact side="bottom" sideOffset={12} />
            </div>
          ) : null}

          <main
            className="flex-1 overflow-y-auto pb-[var(--dashboard-shell-bottom-offset-mobile)] lg:pb-[var(--dashboard-shell-bottom-offset-desktop)]"
          >
            <div
              className={`mx-auto w-full px-3 pb-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-5 sm:pb-5 sm:pt-[calc(env(safe-area-inset-top)+1rem)] lg:px-8 lg:py-5 ${
                shellPolicy.contentWidth === 'workspace' ? 'max-w-none' : 'max-w-[1400px]'
              }`}
            >
              {isDemoMode ? <DemoBar /> : null}
              {children}
            </div>
          </main>

          {shellPolicy.showDesktopAssistantRail ? <IntegratedChatSidebar /> : null}

          <DashboardFloatingNav
            showOnMobile={shellPolicy.showMobileFloatingNav}
            showOnDesktop={shellPolicy.showDesktopFloatingNav}
          />
        </div>
      </LayoutProvider>
    </IncomingReviewStatusProvider>
  );
}
