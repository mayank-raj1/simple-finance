'use client';

import { useEffect, useState, type RefObject } from "react";
import { usePathname } from "next/navigation";

import { AccountTriggerButton } from "@/components/layout/AccountTriggerButton";
import { MobileProfileQuickPanel } from "@/components/layout/MobileProfileQuickPanel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useScrollVisibility } from "@/lib/hooks/useScrollVisibility";
import { cn } from "@/lib/utils";

interface MobileProfileCircleProps {
  scrollContainerRef: RefObject<HTMLElement | null>;
}

export function MobileProfileCircle({
  scrollContainerRef,
}: MobileProfileCircleProps) {
  const pathname = usePathname();
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const { isVisible, resetVisibility } = useScrollVisibility({
    scrollContainerRef,
    onVisibilityChange: (visible) => {
      if (!visible) {
        setOpenPathname(null);
      }
    },
  });

  useEffect(() => {
    resetVisibility();
  }, [pathname, resetVisibility]);

  const open = isVisible && openPathname === pathname;

  return (
    <div
      className={cn(
        "fixed right-4 top-[calc(env(safe-area-inset-top)+16px)] z-[60] transition-all duration-200 lg:hidden",
        isVisible
          ? "translate-y-0 opacity-100 pointer-events-auto"
          : "-translate-y-3 opacity-0 pointer-events-none"
      )}
    >
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpenPathname(nextOpen ? pathname : null);
        }}
      >
        <PopoverTrigger asChild>
          <AccountTriggerButton
            size="mobile"
            className="bg-container/90 shadow-[0_18px_36px_rgba(0,0,0,0.42)] backdrop-blur-xl"
          />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="bottom"
          sideOffset={12}
          className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl border-white/10 bg-container/95 p-4 shadow-[0_18px_36px_rgba(0,0,0,0.42)] backdrop-blur-xl"
        >
          <MobileProfileQuickPanel />
        </PopoverContent>
      </Popover>
    </div>
  );
}
