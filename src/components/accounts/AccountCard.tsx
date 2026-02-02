"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Account, ACCOUNT_TYPES } from "@/lib/types/account";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";
import {
  Wallet,
  PiggyBank,
  CreditCard,
  Banknote,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ImportButton } from "@/components/import/ImportButton";

const iconMap = {
  wallet: Wallet,
  "piggy-bank": PiggyBank,
  "credit-card": CreditCard,
  banknote: Banknote,
};

interface AccountCardProps {
  account: Account;
  onDelete?: (id: string) => void;
}

export function AccountCard({ account, onDelete }: AccountCardProps) {
  const router = useRouter();
  const accountType = ACCOUNT_TYPES[account.type];
  const IconComponent = iconMap[accountType.icon as keyof typeof iconMap] || Wallet;

  return (
    <Card className="hover:bg-muted/50 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <Link
            href={`/accounts/${account.id}`}
            className="flex items-center gap-3 flex-1"
          >
            <div
              className="h-10 w-10 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${account.color}20` }}
            >
              <IconComponent
                className="h-5 w-5"
                style={{ color: account.color }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-primary truncate">{account.name}</p>
              <p className="text-sm text-gray-400">
                {accountType.label}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <MoneyDisplay
              amount={account.balance}
              currency={account.currency}
              className="font-semibold"
              colorCode={account.classification === "liability"}
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/accounts/${account.id}`}>View Details</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/accounts/${account.id}/edit`}>Edit</Link>
                </DropdownMenuItem>
                <ImportButton
                  accountId={account.id}
                  variant="menuItem"
                  onComplete={() => router.refresh()}
                />
                {onDelete && (
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => onDelete(account.id)}
                  >
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
