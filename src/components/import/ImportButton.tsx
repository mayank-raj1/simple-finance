'use client';

/**
 * Reusable Import Button Component
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Upload } from 'lucide-react';
import { ImportDialog } from './ImportDialog';

interface ImportButtonProps {
  accountId?: string; // Pre-select account
  variant?: 'button' | 'menuItem';
  onComplete?: () => void;
}

export function ImportButton({
  accountId,
  variant = 'button',
  onComplete,
}: ImportButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleComplete = () => {
    setIsOpen(false);
    onComplete?.();
  };

  if (variant === 'menuItem') {
    return (
      <>
        <DropdownMenuItem onClick={() => setIsOpen(true)}>
          <Upload className="mr-2 h-4 w-4" />
          Import Transactions
        </DropdownMenuItem>
        <ImportDialog
          open={isOpen}
          onOpenChange={setIsOpen}
          accountId={accountId}
          onComplete={handleComplete}
        />
      </>
    );
  }

  return (
    <>
      <Button onClick={() => setIsOpen(true)} variant="outline">
        <Upload className="mr-2 h-4 w-4" />
        Import
      </Button>
      <ImportDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        accountId={accountId}
        onComplete={handleComplete}
      />
    </>
  );
}
