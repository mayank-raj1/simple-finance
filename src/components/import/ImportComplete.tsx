'use client';

/**
 * Import Complete Success Screen
 */

import { Button } from '@/components/ui/button';
import { CheckCircle } from 'lucide-react';

interface ImportCompleteProps {
  count: number;
  onClose: () => void;
}

export function ImportComplete({ count, onClose }: ImportCompleteProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 space-y-6">
      <div className="rounded-full bg-green-100 p-6">
        <CheckCircle className="h-16 w-16 text-green-600" />
      </div>

      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Import Complete!</h2>
        <p className="text-muted-foreground">
          Successfully imported {count} transaction{count !== 1 ? 's' : ''}
        </p>
      </div>

      <Button onClick={onClose} size="lg">
        Done
      </Button>
    </div>
  );
}
