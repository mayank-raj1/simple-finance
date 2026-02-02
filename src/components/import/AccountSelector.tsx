'use client';

/**
 * Account Selection Step
 */

import { useAccounts } from '@/lib/hooks/useAccounts';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, CheckCircle2, Circle, Wallet, PiggyBank, CreditCard, Banknote } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/formatters';
import { useState } from 'react';
import { ACCOUNT_TYPES } from '@/lib/types/account';

const iconMap = {
  wallet: Wallet,
  'piggy-bank': PiggyBank,
  'credit-card': CreditCard,
  banknote: Banknote,
};

interface AccountSelectorProps {
  onSelect: (accountId: string) => void;
}

export function AccountSelector({ onSelect }: AccountSelectorProps) {
  const { accounts, loading } = useAccounts();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!accounts || accounts.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">
          No accounts found. Please create an account first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Select the account where you want to import transactions
      </p>

      <div className="grid gap-3 max-h-[400px] overflow-y-auto pr-2">
        {accounts.map(account => {
          const isSelected = selectedId === account.id;
          const accountType = ACCOUNT_TYPES[account.type];
          const IconComponent = iconMap[accountType.icon as keyof typeof iconMap] || Wallet;

          return (
            <Card
              key={account.id}
              className={`p-4 cursor-pointer transition-all hover:shadow-md ${
                isSelected
                  ? 'ring-2 ring-primary bg-primary/5 border-primary'
                  : 'hover:bg-accent border-border'
              }`}
              onClick={() => setSelectedId(account.id)}
            >
              <div className="flex items-center gap-4">
                {/* Account Icon */}
                <div
                  className="h-12 w-12 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${account.color}20` }}
                >
                  <IconComponent
                    className="h-6 w-6"
                    style={{ color: account.color }}
                  />
                </div>

                {/* Account Details */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium truncate">{account.name}</h3>
                  <p className="text-sm text-muted-foreground capitalize">
                    {accountType.label}
                  </p>
                </div>

                {/* Balance */}
                <div className="text-right">
                  <p className="font-semibold">
                    {formatCurrency(account.balance)}
                  </p>
                </div>

                {/* Selection Indicator */}
                <div className="shrink-0">
                  {isSelected ? (
                    <CheckCircle2 className="h-6 w-6 text-primary" />
                  ) : (
                    <Circle className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        {selectedId ? (
          <p className="text-sm text-muted-foreground">
            Account selected: <span className="font-medium text-foreground">
              {accounts.find(a => a.id === selectedId)?.name}
            </span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Please select an account to continue
          </p>
        )}
        <Button onClick={() => selectedId && onSelect(selectedId)} disabled={!selectedId}>
          Continue
        </Button>
      </div>
    </div>
  );
}
