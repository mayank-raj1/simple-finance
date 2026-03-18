'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DollarSign } from 'lucide-react';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { AccountTriggerButton } from '@/components/layout/AccountTriggerButton';
import { isNavItemActive, primaryNavItems, secondaryNavItems } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function IconNav() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex flex-col w-[84px] h-screen bg-container border-r border-tertiary shrink-0">
      {/* Logo */}
      <div className="flex items-center justify-center h-16 border-b border-tertiary">
        <Link href="/" className="flex items-center justify-center">
          <div className="h-10 w-10 rounded-xl bg-gray-900 flex items-center justify-center">
            <DollarSign className="h-5 w-5 text-white" />
          </div>
        </Link>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 flex flex-col items-center overflow-y-auto px-3 py-4">
        <div className="flex flex-col items-center gap-2">
          {primaryNavItems.map((item) => {
            const isActive = isNavItemActive(pathname, item);

            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex items-center justify-center w-12 h-12 rounded-xl transition-all',
                  isActive
                    ? 'nav-item-active'
                    : 'text-secondary hover:nav-item-hover hover:text-primary'
                )}
                title={item.label}
              >
                <item.icon className="h-5 w-5" />
              </Link>
            );
          })}
        </div>

        <div className="my-4 h-px w-10 bg-tertiary" />

        <div className="flex flex-col items-center gap-2">
          {secondaryNavItems.map((item) => {
            const isActive = isNavItemActive(pathname, item);

            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex items-center justify-center w-12 h-12 rounded-xl transition-all',
                  isActive
                    ? 'nav-item-active'
                    : 'text-secondary hover:nav-item-hover hover:text-primary'
                )}
                title={item.label}
              >
                <item.icon className="h-5 w-5" />
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Bottom Actions */}
      <div className="flex flex-col items-center py-4 gap-2 border-t border-tertiary">
        <AccountMenu align="end" side="right">
          <AccountTriggerButton size="desktop" />
        </AccountMenu>
      </div>
    </aside>
  );
}
