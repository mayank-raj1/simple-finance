'use client';

import { useState } from 'react';
import { type PopoverContentProps } from '@radix-ui/react-popover';
import { usePathname } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuth } from '@/contexts/AuthContext';
import {
  FloatingNavProfileTrigger,
} from '@/components/layout/DashboardFloatingNavSurface';
import { DashboardOverflowPanel } from '@/components/layout/DashboardOverflowPanel';

interface DashboardOverflowMenuProps {
  compact?: boolean;
  isActive?: boolean;
  align?: PopoverContentProps['align'];
  side?: PopoverContentProps['side'];
  sideOffset?: number;
  className?: string;
}

function getDisplayName(displayName: string | null | undefined, email: string | null | undefined): string {
  if (displayName) {
    return displayName;
  }

  if (email) {
    return email.split('@')[0];
  }

  return 'User';
}

function getShortName(name: string): string {
  return name.split(' ')[0] || name;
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

export function DashboardOverflowMenu({
  compact = false,
  isActive = false,
  align = 'end',
  side = 'top',
  sideOffset = 14,
  className,
}: DashboardOverflowMenuProps) {
  const pathname = usePathname();
  const { user, userProfile } = useAuth();
  const [openPathname, setOpenPathname] = useState<string | null>(null);

  const displayName = getDisplayName(userProfile?.displayName, user?.email);
  const shortName = getShortName(displayName);
  const open = openPathname === pathname;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpenPathname(nextOpen ? pathname : null);
      }}
    >
      <PopoverTrigger asChild>
        <FloatingNavProfileTrigger
          compact={compact}
          isActive={isActive || open}
          name={shortName}
          aria-label={`${displayName} menu`}
          className={className}
          avatar={
            <Avatar
              className={
                compact
                  ? 'h-[49px] w-[49px] ring-[3px] ring-[#d4a25f] ring-offset-1 ring-offset-[#0b0b0b]'
                  : 'h-8 w-8'
              }
            >
              <AvatarImage
                src={user?.photoURL || undefined}
                alt={displayName}
              />
              <AvatarFallback className="bg-gray-700 text-[11px] font-bold text-white">
                {getInitials(userProfile?.displayName, user?.email)}
              </AvatarFallback>
            </Avatar>
          }
        />
      </PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        sideOffset={sideOffset}
        className="w-[min(24rem,calc(100vw-1rem))] rounded-[24px] border-white/10 bg-[#111111]/95 p-4 text-white shadow-[0_18px_36px_rgba(0,0,0,0.42)] backdrop-blur-xl"
      >
        <DashboardOverflowPanel pathname={pathname} onNavigate={() => setOpenPathname(null)} />
      </PopoverContent>
    </Popover>
  );
}
