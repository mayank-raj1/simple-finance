'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { PieChart, CreditCard, MessageSquare, Wallet } from 'lucide-react';

const navItems = [
  { name: 'Overview', href: '/', icon: PieChart },
  { name: 'Transactions', href: '/transactions', icon: CreditCard },
  { name: 'Budget', href: '/budget', icon: Wallet },
  { name: 'Assistant', href: '/chat', icon: MessageSquare },
];

interface MobileBottomNavProps {
  hidden?: boolean;
}

export function MobileBottomNav({ hidden = false }: MobileBottomNavProps) {
  const pathname = usePathname();

  if (hidden) {
    return null;
  }

  return (
    <nav className="fixed bottom-[calc(env(safe-area-inset-bottom)+8px)] left-1/2 z-50 w-[min(20.75rem,calc(100vw-3rem))] -translate-x-1/2 lg:hidden">
      <div className="rounded-full border border-white/10 bg-white/[0.05] p-1 shadow-[0_18px_36px_rgba(0,0,0,0.42)] backdrop-blur-2xl supports-[backdrop-filter]:bg-white/[0.04]">
        <div className="flex h-[52px] items-stretch px-0.5">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'relative -mx-0.5 flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-0 text-[10px] font-medium tracking-[0.01em] transition-all duration-200 first:ml-0 last:mr-0',
                isActive
                  ? 'z-10 -mx-1 bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_10px_rgba(0,0,0,0.16)]'
                  : 'z-0 text-gray-400 hover:bg-white/[0.04] hover:text-white'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon
                className={cn(
                  'h-[17px] w-[17px] shrink-0 transition-transform duration-200',
                  isActive && 'scale-[1.04]'
                )}
              />
              <span className={cn('truncate text-[10px] leading-none', isActive ? 'text-white' : 'text-gray-400')}>
                {item.name}
              </span>
            </Link>
          );
        })}
        </div>
      </div>
    </nav>
  );
}
