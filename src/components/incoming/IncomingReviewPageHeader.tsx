"use client";

import Link from "next/link";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPageHeader } from "@/components/design-system";

interface IncomingReviewPageHeaderProps {
  checking: boolean;
  onCheckAgain: () => void;
}

export function IncomingReviewPageHeader({
  checking,
  onCheckAgain,
}: IncomingReviewPageHeaderProps) {
  return (
    <DashboardPageHeader
      title="Incoming Review"
      leading={
        <Button
          asChild
          type="button"
          variant="dashboard-pill-subtle"
          className="h-9 w-fit text-sm"
        >
          <Link href="/transactions">
            <ArrowLeft className="h-4 w-4" />
            Back to overview
          </Link>
        </Button>
      }
      actions={
        <Button
          type="button"
          variant="dashboard-pill-icon"
          onClick={onCheckAgain}
          disabled={checking}
          aria-label="Refresh incoming review"
          title="Refresh incoming review"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </Button>
      }
    />
  );
}
