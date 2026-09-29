"use client";

import { useState } from "react";
import {
  ArrowRight,
  Gauge,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_USER_DISPLAY_NAME } from "@/lib/demo/config";

const FEATURES = [
  {
    icon: Gauge,
    title: "See your spending pace",
    description: "Month-to-date pacing, category mix, top merchants and upcoming bills.",
  },
  {
    icon: Upload,
    title: "Import statements in seconds",
    description: "Drop a CSV and AI tidies messy merchant names and picks categories.",
  },
  {
    icon: MessageSquareText,
    title: "Capture transactions from alerts",
    description: "Forward bank texts and emails, then review them in one queue.",
  },
  {
    icon: Sparkles,
    title: "Get a coached budget",
    description: "Budget Coach reads your history and suggests realistic cuts.",
  },
];

interface DemoWelcomeProps {
  onStart: () => Promise<void> | void;
}

export function DemoWelcome({ onStart }: DemoWelcomeProps) {
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await onStart();
    } catch {
      setStarting(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-surface px-4 py-10 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_50%_-10%,rgba(255,255,255,0.08),transparent_70%)]"
      />

      <section className="relative w-full max-w-3xl rounded-[1.5rem] border border-white/10 bg-white/[0.035] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-300/[0.08] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Interactive demo
          </span>
          <span className="text-xs text-white/40">No sign-up required</span>
        </div>

        <h1 className="dashboard-display mt-5 text-5xl leading-[0.95] text-white sm:text-6xl">
          Simple Finance
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
          Take a guided tour of the whole app using six months of sample data for{" "}
          <span className="text-white">{DEMO_USER_DISPLAY_NAME}</span>, a product designer in Austin, TX.
          Click around, edit things and try the features. Nothing is real.
        </p>

        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <li
              key={title}
              className="flex gap-3 rounded-2xl border border-white/[0.08] bg-black/10 p-4"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]">
                <Icon className="h-4 w-4 text-white/80" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">{title}</span>
                <span className="mt-1 block text-sm leading-5 text-white/55">{description}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Button size="lg" className="w-full sm:w-auto" disabled={starting} onClick={handleStart}>
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {starting ? "Preparing your demo..." : "Start the demo"}
            {starting ? null : <ArrowRight className="h-4 w-4" />}
          </Button>
          <p className="flex items-start gap-2 text-xs leading-5 text-white/45 sm:max-w-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Everything stays in this browser tab and resets when you close it or choose Reset demo.
          </p>
        </div>
      </section>
    </main>
  );
}
