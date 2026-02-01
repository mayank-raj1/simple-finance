"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
} from "@/lib/services/accountService";
import { Account, AccountFormData } from "@/lib/types/account";
import { convertAmount } from "@/lib/utils/currency";
import { getExchangeRates } from "@/lib/services/exchangeRateService";

export function useAccounts() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAccounts = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await getAccounts(user.uid);
      setAccounts(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const addAccount = async (data: AccountFormData) => {
    if (!user) throw new Error("Not authenticated");
    await createAccount(user.uid, data);
    await fetchAccounts();
  };

  const editAccount = async (id: string, data: Partial<AccountFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateAccount(user.uid, id, data);
    await fetchAccounts();
  };

  const removeAccount = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteAccount(user.uid, id);
    await fetchAccounts();
  };

  return {
    accounts,
    loading,
    error,
    refetch: fetchAccounts,
    addAccount,
    editAccount,
    removeAccount,
  };
}

export function useAccountTotals(baseCurrency: string = "USD") {
  const { user } = useAuth();
  const [totals, setTotals] = useState({ assets: 0, liabilities: 0, netWorth: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTotals() {
      if (!user) return;

      try {
        const accounts = await getAccounts(user.uid);
        const rates = await getExchangeRates();

        const converted = accounts.reduce(
          (acc, account) => {
            if (account.status !== "active") return acc;

            // Convert account balance to base currency
            const convertedBalance = convertAmount(
              account.balance,
              account.currency,
              baseCurrency,
              rates.rates
            );

            if (account.classification === "asset") {
              acc.assets += convertedBalance;
            } else {
              acc.liabilities += convertedBalance;
            }

            return acc;
          },
          { assets: 0, liabilities: 0 }
        );

        setTotals({
          ...converted,
          netWorth: converted.assets - converted.liabilities,
        });
      } catch (err) {
        console.error("Failed to fetch totals:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchTotals();
  }, [user, baseCurrency]);

  return { totals, loading };
}
