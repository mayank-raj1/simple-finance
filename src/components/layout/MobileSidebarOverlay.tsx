'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayout } from '@/contexts/LayoutContext';
import { useAccounts } from '@/lib/hooks/useAccounts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  X,
  Plus,
  Building2,
  CreditCard,
  Landmark,
  PiggyBank,
  Wallet,
  TrendingUp,
  LayoutDashboard,
  ArrowLeftRight,
  FolderOpen,
  Tag,
  PiggyBank as BudgetIcon,
  BarChart3,
  Settings,
  CalendarClock,
} from 'lucide-react';
import { Account } from '@/lib/types/account';

// Account type icons
const accountTypeIcons: Record<string, React.ElementType> = {
  checking: Building2,
  savings: PiggyBank,
  credit_card: CreditCard,
  investment: TrendingUp,
  loan: Landmark,
  cash: Wallet,
};

const quickNavItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Categories', href: '/categories', icon: FolderOpen },
  { name: 'Tags', href: '/tags', icon: Tag },
  { name: 'Budgets', href: '/budgets', icon: BudgetIcon },
  { name: 'Recurring', href: '/recurring', icon: CalendarClock },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function groupAccountsByType(accounts: Account[]) {
  const groups: Record<string, Account[]> = {
    assets: [],
    liabilities: [],
  };

  accounts.forEach((account) => {
    if (account.classification === 'liability') {
      groups.liabilities.push(account);
    } else {
      groups.assets.push(account);
    }
  });

  return groups;
}

export function MobileSidebarOverlay() {
  const { mobileSidebarOpen, closeMobileSidebar } = useLayout();
  const { accounts } = useAccounts();
  const pathname = usePathname();

  const groups = accounts ? groupAccountsByType(accounts) : { assets: [], liabilities: [] };
  const assetsTotal = groups.assets.reduce((sum, acc) => sum + acc.balance, 0);
  const liabilitiesTotal = groups.liabilities.reduce((sum, acc) => sum + Math.abs(acc.balance), 0);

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

        {/* Quick Navigation */}
        <div className="px-3 py-3 border-b border-tertiary">
          <div className="grid grid-cols-4 gap-2">
            {quickNavItems.slice(0, 8).map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={closeMobileSidebar}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 p-2 rounded-lg transition-colors',
                    isActive
                      ? 'bg-gray-800 text-primary'
                      : 'text-secondary hover:bg-container-hover hover:text-primary'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="text-xs font-medium truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Accounts Section */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-4 py-3 flex items-center justify-between">
            <h3 className="text-sm font-medium text-secondary">Accounts</h3>
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="h-8 rounded-lg"
              onClick={closeMobileSidebar}
            >
              <Link href="/accounts/new">
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Link>
            </Button>
          </div>

          {/* Assets */}
          {groups.assets.length > 0 && (
            <div className="px-3 mb-4">
              <div className="flex items-center justify-between px-2 py-1 text-xs font-medium text-secondary">
                <span>Assets</span>
                <span className="text-green-600">{formatCurrency(assetsTotal)}</span>
              </div>
              <div className="space-y-1">
                {groups.assets.map((account) => {
                  const Icon = accountTypeIcons[account.type] || Wallet;
                  return (
                    <Link
                      key={account.id}
                      href={`/accounts/${account.id}`}
                      onClick={closeMobileSidebar}
                      className="flex items-center justify-between px-2 py-2 rounded-lg hover:bg-container-hover transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-green-900/50 text-green-400 flex items-center justify-center">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm text-primary">{account.name}</span>
                      </div>
                      <span className="text-sm font-medium text-primary">
                        {formatCurrency(account.balance)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Liabilities */}
          {groups.liabilities.length > 0 && (
            <div className="px-3 mb-4">
              <div className="flex items-center justify-between px-2 py-1 text-xs font-medium text-secondary">
                <span>Liabilities</span>
                <span className="text-red-600">{formatCurrency(-liabilitiesTotal)}</span>
              </div>
              <div className="space-y-1">
                {groups.liabilities.map((account) => {
                  const Icon = accountTypeIcons[account.type] || Wallet;
                  return (
                    <Link
                      key={account.id}
                      href={`/accounts/${account.id}`}
                      onClick={closeMobileSidebar}
                      className="flex items-center justify-between px-2 py-2 rounded-lg hover:bg-container-hover transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-red-900/50 text-red-400 flex items-center justify-center">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm text-primary">{account.name}</span>
                      </div>
                      <span className="text-sm font-medium text-red-600">
                        {formatCurrency(account.balance)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Net Worth Footer */}
        <div className="px-4 py-4 border-t border-tertiary shrink-0 bg-surface">
          <div className="flex items-center justify-between">
            <span className="text-sm text-secondary">Net Worth</span>
            <span className="text-lg font-semibold text-primary">
              {formatCurrency(assetsTotal - liabilitiesTotal)}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
