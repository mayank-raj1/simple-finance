'use client';

import Link from 'next/link';
import { LogOut } from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/AuthContext';
import { DATE_FORMATS, SUPPORTED_CURRENCIES } from '@/lib/types/user';
import { cn } from '@/lib/utils';
import { isNavItemActive, overflowNavItems } from '@/lib/navigation';
import { isDemoMode } from "@/lib/demo/config";

interface DashboardOverflowPanelProps {
  pathname: string;
  onNavigate?: () => void;
}

function getCurrencyLabel(currencyCode: string | undefined): string {
  if (!currencyCode) {
    return 'Not set';
  }

  const currency = SUPPORTED_CURRENCIES.find((item) => item.code === currencyCode);
  return currency ? `${currency.symbol} ${currency.name} (${currency.code})` : currencyCode;
}

function getDateFormatLabel(dateFormat: string | undefined): string {
  if (!dateFormat) {
    return 'Not set';
  }

  const format = DATE_FORMATS.find((item) => item.value === dateFormat);
  return format?.label || dateFormat;
}

function getInitials(displayName: string | null | undefined, email: string | null | undefined): string {
  const fromName = displayName
    ?.split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  if (fromName) {
    return fromName.slice(0, 2);
  }

  if (email) {
    return email.slice(0, 2).toUpperCase();
  }

  return 'U';
}

export function DashboardOverflowPanel({
  pathname,
  onNavigate,
}: DashboardOverflowPanelProps) {
  const { user, userProfile, logOut } = useAuth();
  const displayName = userProfile?.displayName || 'User';
  const email = userProfile?.email || user?.email || 'No email available';

  return (
    <div className="max-h-[min(70vh,34rem)] space-y-4 overflow-y-auto pr-1">
      <div className="flex items-center gap-3">
        <Avatar className="h-11 w-11 ring-1 ring-white/10">
          <AvatarImage
            src={user?.photoURL || undefined}
            alt={displayName}
          />
          <AvatarFallback className="bg-gray-700 text-sm font-semibold text-gray-200">
            {getInitials(userProfile?.displayName, user?.email)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 space-y-1">
          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
          <p className="truncate text-xs text-slate-400">{email}</p>
        </div>
      </div>

      <div className="grid gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            Currency
          </p>
          <p className="text-sm font-medium text-white">
            {getCurrencyLabel(userProfile?.currency)}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            Date format
          </p>
          <p className="text-sm font-medium text-white">
            {getDateFormatLabel(userProfile?.dateFormat)}
          </p>
        </div>
      </div>

      <Separator className="bg-white/10" />

      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
          Navigate
        </p>
        <div className="grid gap-1">
          {overflowNavItems.map((item) => {
            const isActive = isNavItemActive(pathname, item);

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <Separator className="bg-white/10" />

      <Button
        variant="outline"
        className="w-full justify-start border-white/10 text-red-400 hover:bg-red-500/10 hover:text-red-300"
        onClick={() => {
          onNavigate?.();
          void logOut();
        }}
      >
        <LogOut className="mr-2 h-4 w-4" />
        {isDemoMode ? "Exit demo" : "Log out"}
      </Button>
    </div>
  );
}
