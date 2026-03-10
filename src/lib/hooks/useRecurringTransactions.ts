"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getRecurringTransactions } from "@/lib/services/recurringTransactionService";
import { RecurringTransaction } from "@/lib/types/recurring";

export function useRecurringTransactions(options?: { activeOnly?: boolean }) {
    const { user } = useAuth();
    const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetch() {
            if (!user) return;

            try {
                const data = await getRecurringTransactions(user.uid, {
                    activeOnly: options?.activeOnly ?? true,
                });
                setRecurring(data);
            } catch (err) {
                console.error("Failed to fetch recurring transactions:", err);
            } finally {
                setLoading(false);
            }
        }

        fetch();
    }, [user, options?.activeOnly]);

    return { recurring, loading };
}
