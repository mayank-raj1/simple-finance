'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';

interface DashboardFloatingNavSurfaceProps {
  tabs: ReactNode;
  profileTrigger: ReactNode;
  className?: string;
}

interface DashboardFloatingNavCapsuleProps {
  children: ReactNode;
  className?: string;
}

interface FloatingNavItemProps {
  icon: LucideIcon;
  label: string;
  href?: string;
  isActive?: boolean;
  className?: string;
  title?: string;
  mobileShowLabelWhenActive?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  type?: ButtonHTMLAttributes<HTMLButtonElement>['type'];
  'aria-current'?: 'page';
}

interface FloatingNavProfileTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  avatar: ReactNode;
  name?: string;
  compact?: boolean;
  isActive?: boolean;
}

export function DashboardFloatingNavSurface({
  tabs,
  profileTrigger,
  className,
}: DashboardFloatingNavSurfaceProps) {
  return (
    <DashboardFloatingNavCapsule
      className={cn(
        'flex w-full max-w-[calc(100vw-1.5rem)] items-center gap-1.5 p-2 sm:w-auto sm:max-w-none',
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1">{tabs}</div>
      <div className="mx-0.5 h-7 w-px shrink-0 bg-white/[0.08]" />
      <div className="shrink-0">{profileTrigger}</div>
    </DashboardFloatingNavCapsule>
  );
}

export function DashboardFloatingNavCapsule({
  children,
  className,
}: DashboardFloatingNavCapsuleProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/[0.10] bg-[#171614]/80 shadow-[0_10px_28px_rgba(0,0,0,0.48)] backdrop-blur-xl dashboard-surface',
        className
      )}
    >
      {children}
    </div>
  );
}

export function FloatingNavItem({
  className,
  href,
  icon: Icon,
  isActive = false,
  label,
  mobileShowLabelWhenActive = false,
  onClick,
  type = 'button',
  ...props
}: FloatingNavItemProps) {
  const showMobileLabel = mobileShowLabelWhenActive && isActive;
  const content = (
    <>
      <Icon
        className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'stroke-[2.5]' : 'stroke-2')}
      />
      <span
        aria-hidden={mobileShowLabelWhenActive && !showMobileLabel}
        className={cn(
          'truncate leading-none transition-[max-width,opacity] duration-200 ease-out',
          mobileShowLabelWhenActive
            ? showMobileLabel
              ? 'max-w-[7rem] opacity-100'
              : 'max-w-0 opacity-0'
            : ''
        )}
      >
        {label}
      </span>
    </>
  );

  const classes = cn(
    'flex min-w-0 items-center rounded-xl text-sm transition-[width,padding,background-color,color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--dashboard-accent)]/50',
    mobileShowLabelWhenActive
      ? showMobileLabel
        ? 'h-10 max-w-full flex-none justify-start gap-2 px-3 py-0'
        : 'h-10 w-10 flex-none justify-center px-0 py-0'
      : 'flex-1 justify-center gap-2 px-3 py-2 sm:flex-none sm:px-4',
    isActive
      ? 'bg-white text-black font-semibold shadow-[0_0_0_1px_rgba(255,255,255,0.35),0_10px_22px_rgba(255,255,255,0.10)]'
      : 'text-[#9d9993] font-medium hover:bg-white/[0.06] hover:text-[#edeae4]',
    className
  );

  const sharedProps = mobileShowLabelWhenActive
    ? {
        'aria-label': label,
        title: props.title ?? label,
      }
    : {};

  if (href) {
    return (
      <Link href={href} className={classes} onClick={onClick} {...sharedProps} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} onClick={onClick} {...sharedProps} {...props}>
      {content}
    </button>
  );
}

export const FloatingNavProfileTrigger = forwardRef<
  HTMLButtonElement,
  FloatingNavProfileTriggerProps
>(function FloatingNavProfileTrigger(
  {
    avatar,
    className,
    compact = false,
    isActive = false,
    name,
    type = 'button',
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'rounded-xl transition-all outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--dashboard-accent)]/50',
        compact
          ? cn(
              'flex h-12 w-12 items-center justify-center p-0',
              isActive
                ? 'shadow-[0_0_0_6px_rgba(255,255,255,0.06)]'
                : 'hover:shadow-[0_0_0_4px_rgba(255,255,255,0.04)]'
            )
          : cn(
              'flex items-center gap-3 py-1.5 pl-1.5 pr-3',
              isActive ? 'bg-white/10' : 'hover:bg-white/[0.06]'
            ),
        className
      )}
      {...props}
    >
      {avatar}
      {!compact && name ? (
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="truncate text-sm font-medium leading-none text-white">{name}</span>
        </div>
      ) : null}
    </button>
  );
});
