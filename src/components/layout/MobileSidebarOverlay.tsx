'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayout } from '@/contexts/LayoutContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  X,
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  FolderOpen,
  Tag,
  Settings,
  Upload,
  Bot,
} from 'lucide-react';

const quickNavItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Budget', href: '/budget', icon: Wallet },
  { name: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Import CSV', href: '/transactions/import', icon: Upload },
  { name: 'Categories', href: '/settings/categories', icon: FolderOpen },
  { name: 'Tags', href: '/tags', icon: Tag },
  { name: 'AI Assistant', href: '/chat', icon: Bot },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function MobileSidebarOverlay() {
  const { mobileSidebarOpen, closeMobileSidebar } = useLayout();
  const pathname = usePathname();

  if (!mobileSidebarOpen) {
    return null;
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="lg:hidden fixed inset-0 bg-overlay z-40"
        onClick={closeMobileSidebar}
      />

      {/* Sidebar */}
      <aside className="lg:hidden fixed inset-y-0 left-0 w-[300px] max-w-[80vw] bg-container z-50 flex flex-col shadow-xl animate-in slide-in-from-left duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-tertiary shrink-0">
          <h2 className="text-lg font-semibold text-primary">Menu</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={closeMobileSidebar}
            className="h-10 w-10 rounded-lg"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <div className="space-y-1">
            {quickNavItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={closeMobileSidebar}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors',
                    isActive
                      ? 'bg-gray-800 text-primary'
                      : 'text-secondary hover:bg-container-hover hover:text-primary'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="text-sm font-medium">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </aside>
    </>
  );
}
