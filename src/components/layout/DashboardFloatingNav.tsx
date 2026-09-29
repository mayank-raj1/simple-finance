'use client';

import { usePathname } from 'next/navigation';

import {
  DashboardFloatingNavCapsule,
  DashboardFloatingNavSurface,
  FloatingNavItem,
} from '@/components/layout/DashboardFloatingNavSurface';
import { DashboardOverflowMenu } from '@/components/layout/DashboardOverflowMenu';
import {
  isNavItemActive,
  isOverflowNavActive,
  primaryNavItems,
} from '@/lib/navigation';
import { cn } from '@/lib/utils';

interface DashboardFloatingNavProps {
  showOnMobile?: boolean;
  showOnDesktop?: boolean;
}

function getVisibilityClasses(showOnMobile: boolean, showOnDesktop: boolean): string | null {
  if (!showOnMobile && !showOnDesktop) {
    return null;
  }

  if (showOnMobile && showOnDesktop) {
    return '';
  }

  if (showOnMobile) {
    return 'lg:hidden';
  }

  return 'hidden lg:flex';
}

export function DashboardFloatingNav({
  showOnMobile = true,
  showOnDesktop = true,
}: DashboardFloatingNavProps) {
  const pathname = usePathname();
  const desktopVisibilityClasses = getVisibilityClasses(false, showOnDesktop);
  const mobileVisibilityClasses = getVisibilityClasses(showOnMobile, false);

  if (desktopVisibilityClasses === null && mobileVisibilityClasses === null) {
    return null;
  }

  const overflowActive = isOverflowNavActive(pathname);
  const navItems = primaryNavItems.map((item) => {
    const isActive = isNavItemActive(pathname, item);

    return {
      ...item,
      isActive,
    };
  });

  return (
    <>
      {showOnMobile ? (
        <nav
          data-tour="primary-nav"
          aria-label="Dashboard navigation"
          className={cn(
            'fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+16px)] z-[70] flex justify-center px-3 lg:bottom-6',
            mobileVisibilityClasses
          )}
        >
          <div className="flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-2">
            <DashboardFloatingNavCapsule className="flex min-w-0 items-center justify-between gap-1 overflow-hidden p-2">
              {navItems.map((item) => (
                <FloatingNavItem
                  key={item.id}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  isActive={item.isActive}
                  mobileShowLabelWhenActive
                  aria-current={item.isActive ? 'page' : undefined}
                />
              ))}
            </DashboardFloatingNavCapsule>
            <div className="shrink-0">
              <DashboardOverflowMenu compact isActive={overflowActive} />
            </div>
          </div>
        </nav>
      ) : null}
      {showOnDesktop ? (
        <nav
          data-tour="primary-nav"
          aria-label="Dashboard navigation"
          className={cn(
            'fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+16px)] z-[70] flex justify-center px-3 lg:bottom-6',
            desktopVisibilityClasses
          )}
        >
          <DashboardFloatingNavSurface
            tabs={navItems.map((item) => (
              <FloatingNavItem
                key={item.id}
                href={item.href}
                icon={item.icon}
                label={item.label}
                isActive={item.isActive}
                aria-current={item.isActive ? 'page' : undefined}
              />
            ))}
            profileTrigger={<DashboardOverflowMenu isActive={overflowActive} />}
          />
        </nav>
      ) : null}
    </>
  );
}
