'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAccounts } from '@/lib/hooks/useAccounts';
import { useLayout } from '@/contexts/LayoutContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Building2,
  CreditCard,
  Landmark,
  PiggyBank,
  Wallet,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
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

// Group accounts by classification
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

// Format currency
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

interface AccountGroupProps {
  title: string;
  accounts: Account[];
  total: number;
  defaultOpen?: boolean;
}

function AccountGroup({ title, accounts, total, defaultOpen = true }: AccountGroupProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const pathname = usePathname();

  return (
    <div className="mb-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-secondary hover:text-primary transition-colors"
      >
        <span className="flex items-center gap-2">
          {isOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
          {title}
        </span>
        <span className={cn(
          'text-sm font-medium',
          title === 'Liabilities' ? 'text-red-600' : 'text-primary'
        )}>
          {formatCurrency(total)}
        </span>
      </button>

      {isOpen && (
        <div className="mt-1 space-y-1">
          {accounts.map((account) => {
            const Icon = accountTypeIcons[account.type] || Wallet;
            const isActive = pathname === `/accounts/${account.id}`;

            return (
              <Link
                key={account.id}
                href={`/accounts/${account.id}`}
                className={cn(
                  'flex items-center justify-between px-3 py-2 rounded-lg transition-colors group',
                  isActive
                    ? 'bg-container-inset'
                    : 'hover:bg-container-hover'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={cn(
                    'h-8 w-8 rounded-lg flex items-center justify-center shrink-0',
                    account.classification === 'liability'
                      ? 'bg-red-900/50 text-red-400'
                      : 'bg-green-900/50 text-green-400'
                  )}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm text-primary truncate">
                    {account.name}
                  </span>
                </div>
                <span className={cn(
                  'text-sm font-medium shrink-0',
                  account.classification === 'liability'
                    ? 'text-red-600'
                    : 'text-primary'
                )}>
                  {formatCurrency(account.balance)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AccountSidebar() {
  const { leftSidebarOpen } = useLayout();
  const { accounts, loading } = useAccounts();

  const groups = accounts ? groupAccountsByType(accounts) : { assets: [], liabilities: [] };

  const assetsTotal = groups.assets.reduce((sum, acc) => sum + acc.balance, 0);
  const liabilitiesTotal = groups.liabilities.reduce((sum, acc) => sum + Math.abs(acc.balance), 0);

  if (!leftSidebarOpen) {
    return null;
  }

  return (
    <aside className="hidden lg:flex flex-col w-[280px] max-w-[320px] h-screen bg-surface border-r border-tertiary shrink-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-tertiary shrink-0">
        <h2 className="text-lg font-semibold text-primary">Accounts</h2>
        <Button
          variant="ghost"
          size="icon"
          asChild
          className="h-8 w-8 rounded-lg"
        >
          <Link href="/accounts/new">
            <Plus className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Account List */}
      <div className="flex-1 overflow-y-auto py-4 px-2">
        {loading ? (
          <div className="space-y-4">
            <div className="px-3 space-y-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
            <div className="px-3 space-y-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        ) : (
          <>
            {groups.assets.length > 0 && (
              <AccountGroup
                title="Assets"
                accounts={groups.assets}
                total={assetsTotal}
              />
            )}

            {groups.liabilities.length > 0 && (
              <AccountGroup
                title="Liabilities"
                accounts={groups.liabilities}
                total={-liabilitiesTotal}
              />
            )}

            {accounts?.length === 0 && (
              <div className="text-center py-8">
                <p className="text-secondary text-sm mb-4">No accounts yet</p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/accounts/new">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Account
                  </Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Net Worth Summary */}
      <div className="px-4 py-4 border-t border-tertiary shrink-0 bg-container">
        <div className="flex items-center justify-between">
          <span className="text-sm text-secondary">Net Worth</span>
          <span className="text-lg font-semibold text-primary">
            {formatCurrency(assetsTotal - liabilitiesTotal)}
          </span>
        </div>
      </div>
    </aside>
  );
}
