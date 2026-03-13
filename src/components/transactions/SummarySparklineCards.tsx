'use client';

import { MoneyDisplay } from '@/components/shared/MoneyDisplay';

interface SummarySparklineCardsProps {
    income: number;  // in cents
    expenses: number; // in cents
    net: number; // in cents
    loading?: boolean;
}

// Decorative SVG sparkline paths — purely visual, not data-driven
function Sparkline({ color, path }: { color: string; path: string }) {
    return (
        <svg
            viewBox="0 0 120 32"
            className="w-full h-8 mt-2"
            preserveAspectRatio="none"
        >
            <defs>
                <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
            </defs>
            {/* Fill area */}
            <path
                d={`${path} L120,32 L0,32 Z`}
                fill={`url(#grad-${color.replace('#', '')})`}
            />
            {/* Stroke line */}
            <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function SummarySparklineCards({
    income,
    expenses,
    net,
    loading = false,
}: SummarySparklineCardsProps) {
    if (loading) {
        return (
            <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2 rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                        <div className="h-3 w-16 animate-pulse rounded bg-gray-800" />
                        <div className="h-8 w-32 animate-pulse rounded bg-gray-800" />
                        <div className="h-8 w-full animate-pulse rounded bg-gray-800" />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
            {/* Income */}
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                <p className="text-sm text-gray-400 mb-1">Income</p>
                <MoneyDisplay
                    amount={income}
                    className="text-2xl font-bold text-success sm:text-3xl"
                />
                <Sparkline
                    color="#12B76A"
                    path="M0,20 C10,18 20,14 30,16 C40,18 50,12 60,10 C70,8 80,14 90,12 C100,10 110,8 120,6"
                />
            </div>

            {/* Expenses */}
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                <p className="text-sm text-gray-400 mb-1">Expenses</p>
                <MoneyDisplay
                    amount={expenses}
                    className="text-2xl font-bold text-danger sm:text-3xl"
                />
                <Sparkline
                    color="#ED4E4E"
                    path="M0,8 C10,10 20,14 30,12 C40,10 50,16 60,18 C70,20 80,16 90,18 C100,20 110,22 120,20"
                />
            </div>

            {/* Net Saving */}
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                <p className="text-sm text-gray-400 mb-1">Net Saving</p>
                <MoneyDisplay
                    amount={net}
                    className="text-2xl font-bold sm:text-3xl"
                    colorCode
                />
                <Sparkline
                    color={net >= 0 ? '#ffffff' : '#ED4E4E'}
                    path="M0,24 C10,22 20,18 30,20 C40,22 50,16 60,14 C70,12 80,16 90,10 C100,8 110,12 120,8"
                />
            </div>
        </div>
    );
}
