'use client';

import type { ReactNode } from "react";

import Link from "next/link";

import { useAuth } from "@/contexts/AuthContext";
import { accountActions } from "@/lib/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AccountMenuProps {
  children: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
}

export function AccountMenu({
  children,
  align = "end",
  side = "bottom",
}: AccountMenuProps) {
  const { user, userProfile, logOut } = useAuth();
  const displayName = userProfile?.displayName || "User";
  const email = userProfile?.email || user?.email || "No email available";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} side={side} className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{displayName}</p>
            <p className="text-xs leading-none text-muted-foreground truncate">
              {email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {accountActions.map((action) => {
          if (action.kind === "link") {
            return (
              <DropdownMenuItem key={action.id} asChild>
                <Link href={action.href} className="cursor-pointer">
                  <action.icon className="mr-2 h-4 w-4" />
                  {action.label}
                </Link>
              </DropdownMenuItem>
            );
          }

          return (
            <DropdownMenuItem
              key={action.id}
              variant={action.variant}
              className="cursor-pointer"
              onClick={() => void logOut()}
            >
              <action.icon className="mr-2 h-4 w-4" />
              {action.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
