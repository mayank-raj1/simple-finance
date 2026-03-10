"use client";

import { useAuth } from "@/contexts/AuthContext";
import { PacingGraph } from "@/components/overview/PacingGraph";
import { CategoryBreakdown } from "@/components/overview/CategoryBreakdown";
import { MerchantAnalytics } from "@/components/overview/MerchantAnalytics";
import { RecurringCalendar } from "@/components/overview/RecurringCalendar";
import { Search, Plus } from "lucide-react";
import Link from "next/link";

export default function OverviewPage() {
  const { userProfile } = useAuth();

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Overview
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href="/transactions"
            className="glass-card-sm px-4 py-2 text-sm text-[#9ca3af] hover:text-white transition-colors duration-500 ease-out flex items-center gap-2 glass-hover hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]"
          >
            <Search className="w-4 h-4" />
            Search
          </Link>
          <Link
            href="/transactions/new"
            className="glass-card-sm px-4 py-2 text-sm text-[#9ca3af] hover:text-white transition-colors duration-500 ease-out flex items-center gap-2 glass-hover hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]"
          >
            <Plus className="w-4 h-4" />
            New Entry
          </Link>
        </div>
      </div>

      {/* Hero: Pacing Graph */}
      <PacingGraph />

      {/* Bottom 3-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <CategoryBreakdown />
        <MerchantAnalytics />
        <RecurringCalendar />
      </div>
    </div>
  );
}
