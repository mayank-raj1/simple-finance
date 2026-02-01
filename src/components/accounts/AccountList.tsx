"use client";

import { Account } from "@/lib/types/account";
import { AccountCard } from "./AccountCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/MoneyDisplay";

interface AccountListProps {
  accounts: Account[];
  onDelete?: (id: string) => void;
}

export function AccountList({ accounts, onDelete }: AccountListProps) {
  const assets = accounts.filter((a) => a.classification === "asset" && a.status === "active");
  const liabilities = accounts.filter((a) => a.classification === "liability" && a.status === "active");

  const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
  const totalLiabilities = liabilities.reduce((sum, a) => sum + a.balance, 0);
  const netWorth = totalAssets - totalLiabilities;

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">
              Total Assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={totalAssets}
              className="text-2xl font-bold text-green-600"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">
              Total Liabilities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={totalLiabilities}
              className="text-2xl font-bold text-red-600"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">
              Net Worth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MoneyDisplay
              amount={netWorth}
              className="text-2xl font-bold"
              colorCode
            />
          </CardContent>
        </Card>
      </div>

      {/* Assets */}
      {assets.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center justify-between">
            <span>Assets</span>
            <MoneyDisplay
              amount={totalAssets}
              className="text-green-600"
            />
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {assets.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      )}

      {/* Liabilities */}
      {liabilities.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center justify-between">
            <span>Liabilities</span>
            <MoneyDisplay
              amount={totalLiabilities}
              className="text-red-600"
            />
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {liabilities.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
