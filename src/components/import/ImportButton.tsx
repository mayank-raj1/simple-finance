'use client';

/**
 * Reusable Import Button Component
 */

import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Upload } from 'lucide-react';
import Link from 'next/link';

interface ImportButtonProps {
  importSourceId?: string; // Pre-select import source
  variant?: 'button' | 'menuItem';
  onComplete?: () => void;
}

export function ImportButton({
  importSourceId,
  variant = 'button',
}: ImportButtonProps) {
  const href = importSourceId
    ? `/transactions/import?sourceId=${encodeURIComponent(importSourceId)}`
    : '/transactions/import';

  if (variant === 'menuItem') {
    return (
      <DropdownMenuItem asChild>
        <Link href={href}>
          <Upload className="mr-2 h-4 w-4" />
          Import Transactions
        </Link>
      </DropdownMenuItem>
    );
  }

  return (
    <Button asChild variant="outline">
      <Link href={href}>
        <Upload className="mr-2 h-4 w-4" />
        Import
      </Link>
    </Button>
  );
}
