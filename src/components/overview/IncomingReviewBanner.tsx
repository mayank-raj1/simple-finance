"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IncomingMessageSummary } from "@/lib/types/incomingMessage";
import { cn } from "@/lib/utils";
import { DashboardSurface } from "@/components/design-system";

interface IncomingReviewBannerCopy {
  body: string;
}

export function getIncomingReviewBannerCopy(
  summary: IncomingMessageSummary
): IncomingReviewBannerCopy {
  if (summary.awaitingReview > 0) {
    return {
      body: `${summary.awaitingReview} ready for review`,
    };
  }

  if (summary.processing > 0) {
    return {
      body: `${summary.processing} processing now`,
    };
  }

  return {
    body: `${summary.queued} waiting in queue`,
  };
}

function useMountAnimation(delay = 0) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setMounted(true), delay);
    return () => window.clearTimeout(timeoutId);
  }, [delay]);

  return mounted;
}

function StatusDot() {
  return (
    <span className="relative flex h-2 w-2 shrink-0">
      <span
        className="absolute inline-flex h-full w-full rounded-full bg-amber-400/45"
        style={{ animation: "incoming-review-banner-breathe 2.6s ease-in-out infinite alternate" }}
      />
      <span
        className="relative inline-flex h-2 w-2 rounded-full bg-amber-400"
        style={{ animation: "incoming-review-banner-core 2.6s ease-in-out infinite alternate" }}
      />
    </span>
  );
}

function Divider() {
  return <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />;
}

function ShimmerOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-y-0 -left-1/3 w-2/3 bg-gradient-to-r from-transparent via-amber-300/12 to-transparent blur-xl"
      style={{ animation: "incoming-review-banner-shimmer 5.2s ease-in-out infinite alternate" }}
    />
  );
}

function SegmentedBar({ summary }: { summary: IncomingMessageSummary }) {
  const mounted = useMountAnimation(100);
  const segments: Array<{ color: string; delay: number }> = [];
  let index = 0;

  for (let i = 0; i < summary.queued; i += 1) {
    segments.push({ color: "bg-slate-500/60", delay: index });
    index += 1;
  }

  for (let i = 0; i < summary.processing; i += 1) {
    segments.push({ color: "bg-cyan-400/70", delay: index });
    index += 1;
  }

  for (let i = 0; i < summary.awaitingReview; i += 1) {
    segments.push({ color: "bg-amber-400/80", delay: index });
    index += 1;
  }

  return (
    <div className="flex items-center gap-[3px]">
      {segments.map((segment, index) => (
        <div
          key={`${segment.color}-${index}`}
          className={cn(
            "h-3 w-2.5 rounded-[3px] transition-all duration-200 ease-out",
            segment.color,
            mounted ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
          )}
          style={{ transitionDelay: `${segment.delay * 40}ms`, transformOrigin: "bottom" }}
        />
      ))}
    </div>
  );
}

export function IncomingReviewBanner({ summary }: { summary: IncomingMessageSummary }) {
  const mounted = useMountAnimation();
  const copy = getIncomingReviewBannerCopy(summary);

  return (
    <>
      <style>{`
        @keyframes incoming-review-banner-breathe {
          0% {
            transform: scale(0.9);
            opacity: 0.18;
          }
          100% {
            transform: scale(2.35);
            opacity: 0;
          }
        }

        @keyframes incoming-review-banner-core {
          0% {
            transform: scale(0.98);
            opacity: 0.84;
          }
          100% {
            transform: scale(1.06);
            opacity: 1;
          }
        }

        @keyframes incoming-review-banner-shimmer {
          0% { transform: translateX(0%); opacity: 0.15; }
          100% { transform: translateX(200%); opacity: 0.32; }
        }
      `}</style>

      <DashboardSurface
        className={cn(
          "group relative overflow-hidden transition-all duration-200 ease-out",
          mounted ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0",
          "hover:border-white/[0.14]"
        )}
        padding="none"
      >
        <ShimmerOverlay />

        <div className="flex items-center gap-2.5 px-4 py-2.5">
          <StatusDot />
          <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">
            Incoming Review
          </span>
          <div className="ml-auto flex items-center gap-3">
            <SegmentedBar summary={summary} />
          </div>
        </div>

        <Divider />

        <div className="flex items-center justify-between gap-3 px-4 py-2.5">
          <p className="text-sm text-slate-300">
            <span className="font-medium text-white">{copy.body}</span>
          </p>
          <Button
            asChild
            variant="dashboard-pill"
            size="sm"
            className="h-8 shrink-0 bg-white/[0.08] hover:bg-white/[0.14] hover:shadow-[0_0_16px_rgba(251,191,36,0.1)]"
          >
            <Link href="/transactions/incoming" className="flex items-center gap-2">
              Review
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </Button>
        </div>
      </DashboardSurface>
    </>
  );
}
