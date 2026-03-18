'use client';

import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { CircularTriggerButton } from "@/components/layout/CircularTriggerButton";

interface AccountTriggerButtonProps {
  size?: "mobile" | "desktop";
}

type AccountTriggerButtonComponentProps = AccountTriggerButtonProps &
  Omit<ComponentPropsWithoutRef<typeof CircularTriggerButton>, "size">;

function getInitials(displayName: string | null | undefined, email: string | null | undefined): string {
  const fromName = displayName
    ?.split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  if (fromName) {
    return fromName.slice(0, 2);
  }

  if (email) {
    return email.slice(0, 2).toUpperCase();
  }

  return "U";
}

export const AccountTriggerButton = forwardRef<
  HTMLButtonElement,
  AccountTriggerButtonComponentProps
>(function AccountTriggerButton(
  {
    size = "mobile",
    ...props
  },
  ref
) {
  const { user, userProfile } = useAuth();
  const initials = getInitials(userProfile?.displayName, user?.email);

  return (
    <CircularTriggerButton
      ref={ref}
      aria-label="Open account menu"
      size={size}
      {...props}
    >
      <Avatar className={size === "desktop" ? "h-9 w-9" : "h-8 w-8"}>
        <AvatarImage
          src={user?.photoURL || undefined}
          alt={userProfile?.displayName || user?.email || "User"}
        />
        <AvatarFallback className="bg-gray-700 text-gray-200 text-sm">
          {initials}
        </AvatarFallback>
      </Avatar>
    </CircularTriggerButton>
  );
});
