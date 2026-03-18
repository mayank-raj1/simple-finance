'use client';

import { MoneyDisplay } from '@/components/shared/MoneyDisplay';
import type { TransactionCategorySpending } from '@/lib/utils/transactionPageData';

interface CategoryPercentageBarProps {
    categories: TransactionCategorySpending[];
    loading?: boolean;
}

export function CategoryPercentageBar({
    categories,
    loading = false,
}: CategoryPercentageBarProps) {
    if (loading) {
        return (
            <div className="space-y-3">
                <div className="h-8 w-full animate-pulse rounded-full bg-gray-800" />
                <div className="flex gap-6">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-4 w-24 animate-pulse rounded bg-gray-800" />
                    ))}
                </div>
            </div>
        );
    }

    if (categories.length === 0) {
        return null;
    }

    const totalSpending = categories.reduce((sum, cat) => sum + cat.total, 0);
    if (totalSpending === 0) return null;

    // Take top categories, group the rest as "Other"
    const MAX_SEGMENTS = 5;
    const topCategories = categories.slice(0, MAX_SEGMENTS);
    const otherCategories = categories.slice(MAX_SEGMENTS);
    const otherTotal = otherCategories.reduce((sum, cat) => sum + cat.total, 0);

    const segments = [
        ...topCategories.map((cat) => ({
            name: cat.categoryName,
            color: cat.categoryColor,
            amount: cat.total,
            percent: Math.round((cat.total / totalSpending) * 100),
        })),
        ...(otherTotal > 0
            ? [
                {
                    name: 'Other',
                    color: '#5C5C5C',
                    amount: otherTotal,
                    percent: Math.round((otherTotal / totalSpending) * 100),
                },
            ]
            : []),
    ];

    // Ensure percentages add up to 100
    const percentSum = segments.reduce((s, seg) => s + seg.percent, 0);
    if (percentSum !== 100 && segments.length > 0) {
        segments[0].percent += 100 - percentSum;
    }

    return (
        <div className="space-y-3">
            {/* Stacked bar */}
            <div className="flex h-8 w-full overflow-hidden rounded-full">
                {segments.map((seg, i) => (
                    <div
                        key={seg.name}
                        className="flex items-center justify-center text-xs font-medium text-white transition-all"
                        style={{
                            width: `${seg.percent}%`,
                            backgroundColor: seg.color,
                            // Rounded ends only at the very start and end of the bar
                            borderTopLeftRadius: i === 0 ? '9999px' : 0,
                            borderBottomLeftRadius: i === 0 ? '9999px' : 0,
                            borderTopRightRadius: i === segments.length - 1 ? '9999px' : 0,
                            borderBottomRightRadius: i === segments.length - 1 ? '9999px' : 0,
                        }}
                    >
                        {seg.percent >= 10 && `${seg.percent}%`}
                    </div>
                ))}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-x-6 gap-y-2">
                {segments.map((seg) => (
                    <div key={seg.name} className="flex items-center gap-2 text-sm">
                        <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-gray-400">{seg.name}</span>
                        <MoneyDisplay
                            amount={seg.amount}
                            className="font-medium text-primary"
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
