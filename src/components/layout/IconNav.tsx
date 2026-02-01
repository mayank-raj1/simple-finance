'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  PieChart,
  Wallet,
  CreditCard,
  Map,
  MessageSquare,
  HelpCircle,
  Settings,
  DollarSign,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { useLayout } from '@/contexts/LayoutContext';

const mainNavItems = [
  { name: 'Dashboard', href: '/', icon: PieChart },
  { name: 'Accounts', href: '/accounts', icon: Wallet },
  { name: 'Transactions', href: '/transactions', icon: CreditCard },
  { name: 'Budgets', href: '/budgets', icon: Map },
];

export function IconNav() {
  const pathname = usePathname();
  const { user, logOut } = useAuth();
  const { toggleLeftSidebar } = useLayout();

  const userInitials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : 'U';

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
      <nav className="flex-1 flex flex-col items-center py-4 gap-2">
        {mainNavItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center justify-center w-12 h-12 rounded-xl transition-all',
                isActive
                  ? 'nav-item-active'
                  : 'text-secondary hover:nav-item-hover hover:text-primary'
              )}
              title={item.name}
            >
              <item.icon className="h-5 w-5" />
            </Link>
          );
        })}

        {/* AI Assistant - separate for emphasis */}
        <Link
          href="/chat"
          className={cn(
            'flex items-center justify-center w-12 h-12 rounded-xl transition-all mt-2',
            pathname.startsWith('/chat')
              ? 'bg-blue-900/50 text-blue-400'
              : 'text-secondary hover:nav-item-hover hover:text-primary'
          )}
          title="AI Assistant"
        >
          <MessageSquare className="h-5 w-5" />
        </Link>
      </nav>

      {/* Bottom Actions */}
      <div className="flex flex-col items-center py-4 gap-2 border-t border-tertiary">
        {/* Toggle Sidebar Button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleLeftSidebar}
          className="w-12 h-12 rounded-xl text-secondary hover:nav-item-hover hover:text-primary"
          title="Toggle Sidebar"
        >
          <Wallet className="h-5 w-5" />
        </Button>

        {/* Help */}
        <Link
          href="/help"
          className="flex items-center justify-center w-12 h-12 rounded-xl text-secondary hover:nav-item-hover hover:text-primary transition-all"
          title="Help"
        >
          <HelpCircle className="h-5 w-5" />
        </Link>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center justify-center w-12 h-12 rounded-xl hover:nav-item-hover transition-all"
              title="User Menu"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-gray-700 text-gray-200 text-sm">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="right" className="w-56">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium text-primary truncate">
                {user?.email}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings" className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => logOut()}
              className="cursor-pointer text-red-600 focus:text-red-600"
            >
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
