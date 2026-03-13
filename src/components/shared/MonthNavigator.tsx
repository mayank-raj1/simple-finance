'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface MonthNavigatorProps {
    year: number;
    month: number; // 1-indexed
    onMonthChange: (year: number, month: number) => void;
}

export function MonthNavigator({ year, month, onMonthChange }: MonthNavigatorProps) {
    const date = new Date(year, month - 1, 1);
    const label = format(date, 'MMMM yyyy');

    const handlePrev = () => {
        if (month === 1) {
            onMonthChange(year - 1, 12);
        } else {
            onMonthChange(year, month - 1);
        }
    };

    const handleNext = () => {
        if (month === 12) {
            onMonthChange(year + 1, 1);
        } else {
            onMonthChange(year, month + 1);
        }
    };

    return (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/8 bg-white/[0.03] px-2 py-1.5 sm:justify-start">
            <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full text-gray-400 hover:text-primary"
                onClick={handlePrev}
            >
                <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="flex min-w-0 flex-1 items-center justify-center gap-2 px-2 py-1.5 text-sm font-medium text-primary sm:flex-none">
                <Calendar className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="truncate">{label}</span>
            </div>

            <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full text-gray-400 hover:text-primary"
                onClick={handleNext}
            >
                <ChevronRight className="h-4 w-4" />
            </Button>
        </div>
    );
}
