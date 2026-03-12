'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getSpendingByCategory } from '@/lib/services/transactionService';

export interface CategorySpending {
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    total: number; // in cents
}

export function useSpendingByCategory(year: number, month: number) {
    const { user } = useAuth();
    const [categories, setCategories] = useState<CategorySpending[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchSpending = useCallback(async () => {
        if (!user) return;

        try {
            setLoading(true);
            const data = await getSpendingByCategory(user.uid, year, month);
            setCategories(data);
            setError(null);
        } catch (err) {
            setError(err as Error);
        } finally {
            setLoading(false);
        }
    }, [user, year, month]);

    useEffect(() => {
        fetchSpending();
    }, [fetchSpending]);

    return { categories, loading, error, refetch: fetchSpending };
}
