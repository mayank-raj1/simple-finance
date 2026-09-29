'use client';

import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";
import { isDemoMode } from "@/lib/demo/config";
import { DATE_FORMATS, SUPPORTED_CURRENCIES } from "@/lib/types/user";

function getCurrencyLabel(currencyCode: string | undefined): string {
  if (!currencyCode) {
    return "Not set";
  }

  const currency = SUPPORTED_CURRENCIES.find((item) => item.code === currencyCode);
  return currency ? `${currency.symbol} ${currency.name} (${currency.code})` : currencyCode;
}

function getDateFormatLabel(dateFormat: string | undefined): string {
  if (!dateFormat) {
    return "Not set";
  }

  const format = DATE_FORMATS.find((item) => item.value === dateFormat);
  return format?.label || dateFormat;
}

export function MobileProfileQuickPanel() {
  const { user, userProfile, logOut } = useAuth();
  const displayName = userProfile?.displayName || "User";
  const email = userProfile?.email || user?.email || "No email available";

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-secondary">
          Quick settings
        </p>
        <p className="text-sm font-medium text-primary">{displayName}</p>
        <p className="truncate text-xs text-secondary">{email}</p>
      </div>

      <Separator className="bg-white/10" />

      <div className="space-y-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-secondary">
            Preferences
          </p>
          <div className="grid gap-2 rounded-xl bg-black/10 p-3">
            <div className="space-y-1">
              <p className="text-xs text-secondary">Currency</p>
              <p className="text-sm font-medium text-primary">
                {getCurrencyLabel(userProfile?.currency)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-secondary">Date format</p>
              <p className="text-sm font-medium text-primary">
                {getDateFormatLabel(userProfile?.dateFormat)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full justify-start border-white/10 text-danger hover:bg-red-950/20 hover:text-danger"
        onClick={() => void logOut()}
      >
        <LogOut className="mr-2 h-4 w-4" />
        {isDemoMode ? "Exit demo" : "Log out"}
      </Button>
    </div>
  );
}
