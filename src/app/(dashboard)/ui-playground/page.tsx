"use client";

import { useState } from "react";
import { 
  Sparkles, 
  LayoutGrid, 
  Activity, 
  Settings, 
  LogOut, 
  PieChart,
  MessageSquare
} from "lucide-react";
import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  DashboardFloatingNavSurface,
  FloatingNavItem,
  FloatingNavProfileTrigger,
} from "@/components/layout/DashboardFloatingNavSurface";
import { applyMerchantOverrideToMatchingTransactions } from "@/lib/utils/importTransparency";
import {
  hasBlockingParsedTransactionIssues,
  mergeParsedTransactionReviewIssues,
} from "@/lib/utils/parsedTransactionReview";
import { IncomingReviewPageHeader } from "@/components/incoming/IncomingReviewPageHeader";
import { IncomingReviewWorkspace } from "@/components/incoming/IncomingReviewWorkspace";

const DEMO_CATEGORIES: Category[] = [
  {
    id: "groceries",
    name: "Groceries",
    color: "#12B76A",
    icon: "shopping-basket",
    classification: "expense",
    type: "variable",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: {} as Category["createdAt"],
  },
  {
    id: "subscriptions",
    name: "Subscriptions",
    color: "#875BF7",
    icon: "repeat",
    classification: "expense",
    type: "fixed",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 1,
    createdAt: {} as Category["createdAt"],
  },
  {
    id: "dining",
    name: "Dining",
    color: "#F79009",
    icon: "utensils",
    classification: "expense",
    type: "variable",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 2,
    createdAt: {} as Category["createdAt"],
  },
  {
    id: "transport",
    name: "Transport",
    color: "#FDB022",
    icon: "car",
    classification: "expense",
    type: "variable",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 3,
    createdAt: {} as Category["createdAt"],
  },
  {
    id: "income",
    name: "Income",
    color: "#2E90FA",
    icon: "wallet",
    classification: "income",
    type: "income",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 4,
    createdAt: {} as Category["createdAt"],
  },
];

function createDemoItems(): IncomingMessageReviewItem[] {
  return [
    {
      id: "demo-1",
      incomingMessageId: "demo-1",
      receivedAtIso: "2026-03-15T13:00:00.000Z",
      dateOnlyIso: "2026-03-15",
      parseStatus: "parsed",
      fieldConfidence: { date: 0.96, merchant: 0.99, amount: 0.99, entryType: 0.97 },
      importSourceId: "source-visa",
      importSourceName: "Chase SMS",
      date: new Date("2026-03-15T12:00:00.000Z"),
      name: "Whole Foods Market",
      cleanedMerchant: "Whole Foods Market",
      rawDescription: "WHOLEFDS MKT 10847 AUSTIN TX",
      amount: 8732,
      type: "expense",
      categoryId: "groceries",
      selected: true,
      merchantDecision: {
        rawDescription: "WHOLEFDS MKT 10847 AUSTIN TX",
        suggestedCleanedMerchant: "Whole Foods Market",
        finalCleanedMerchant: "Whole Foods Market",
        suggestedSource: "ai",
        finalSource: "ai",
        suggestedConfidence: 0.99,
        finalConfidence: 0.99,
        suggestedTier: "green",
        finalTier: "green",
      },
      categoryDecision: {
        suggestedCategoryId: "groceries",
        finalCategoryId: "groceries",
        suggestedSource: "memory",
        finalSource: "memory",
        suggestedConfidence: 0.94,
        finalConfidence: 0.94,
        suggestedTier: "green",
        finalTier: "green",
        ruleApplied: false,
        manualOverride: false,
      },
      reviewIssues: [],
    },
    {
      id: "demo-2",
      incomingMessageId: "demo-2",
      receivedAtIso: "2026-03-15T12:30:00.000Z",
      dateOnlyIso: "2026-03-15",
      parseStatus: "parsed",
      fieldConfidence: { date: 0.98, merchant: 0.98, amount: 0.99, entryType: 0.98 },
      importSourceId: "source-visa",
      importSourceName: "Chase SMS",
      date: new Date("2026-03-15T12:00:00.000Z"),
      name: "Spotify",
      cleanedMerchant: "Spotify",
      rawDescription: "SPOTIFY USA 0348271625",
      amount: 1499,
      type: "expense",
      categoryId: "subscriptions",
      selected: true,
      reviewIssues: [],
    },
    {
      id: "demo-3",
      incomingMessageId: "demo-3",
      receivedAtIso: "2026-03-14T21:00:00.000Z",
      dateOnlyIso: "2026-03-14",
      parseStatus: "partial",
      fieldConfidence: { date: 0.88, merchant: 0.52, amount: 0.99, entryType: 0.95 },
      importSourceId: "source-amex",
      importSourceName: "Amex Email",
      date: new Date("2026-03-14T12:00:00.000Z"),
      name: "Uber Eats",
      cleanedMerchant: "Uber Eats",
      rawDescription: "UBER EATS PENDING AUSTIN TX",
      amount: 3450,
      type: "expense",
      categoryId: "dining",
      selected: true,
      reviewIssues: [
        {
          field: "notes",
          message: "Category assigned with low confidence (0.54).",
          severity: "warning",
        },
      ],
    },
    {
      id: "demo-4",
      incomingMessageId: "demo-4",
      receivedAtIso: "2026-03-14T18:00:00.000Z",
      dateOnlyIso: "2026-03-14",
      parseStatus: "unparsed",
      fieldConfidence: { date: 0.7, merchant: 0.12, amount: 0.95, entryType: 0.9 },
      importSourceId: "source-amex",
      importSourceName: "Amex Email",
      date: new Date("2026-03-14T12:00:00.000Z"),
      name: "",
      cleanedMerchant: "",
      rawDescription: "POS PURCHASE 928471 LOC 1847",
      amount: 4250,
      type: "expense",
      categoryId: undefined,
      selected: false,
      reviewIssues: [
        {
          field: "merchant",
          message: "Merchant could not be identified from raw text.",
          severity: "error",
        },
        {
          field: "notes",
          message: "Gemini could not confidently parse this message. Review all fields before import.",
          severity: "warning",
        },
      ],
    },
    {
      id: "demo-5",
      incomingMessageId: "demo-5",
      receivedAtIso: "2026-03-14T16:00:00.000Z",
      dateOnlyIso: "2026-03-14",
      parseStatus: "parsed",
      fieldConfidence: { date: 0.99, merchant: 0.97, amount: 0.99, entryType: 0.99 },
      importSourceId: "source-visa",
      importSourceName: "Chase SMS",
      date: new Date("2026-03-14T12:00:00.000Z"),
      name: "Stripe Payout",
      cleanedMerchant: "Stripe Payout",
      rawDescription: "STRIPE TRANSFER PAYOUT 20260313",
      amount: -428000,
      type: "income",
      categoryId: "income",
      selected: true,
      reviewIssues: [],
    },
    {
      id: "demo-6",
      incomingMessageId: "demo-6",
      receivedAtIso: "2026-03-13T13:00:00.000Z",
      dateOnlyIso: "2026-03-13",
      parseStatus: "parsed",
      fieldConfidence: { date: 0.97, merchant: 0.94, amount: 0.98, entryType: 0.98 },
      importSourceId: "source-amex",
      importSourceName: "Amex Email",
      date: new Date("2026-03-13T12:00:00.000Z"),
      name: "Shell Gas",
      cleanedMerchant: "Shell Gas",
      rawDescription: "SHELL OIL 57442189924 AUSTIN TX",
      amount: 5240,
      type: "expense",
      categoryId: "transport",
      selected: true,
      reviewIssues: [],
    },
  ];
}

function MixedInteractiveVariant1() {
  const [activeTab, setActiveTab] = useState("overview");
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const tabs = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "activity", label: "Activity", icon: Activity },
    { id: "budget", label: "Budget", icon: PieChart },
    { id: "chat", label: "Chat", icon: MessageSquare },
  ];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full max-w-2xl text-center text-[13px] text-slate-500 font-medium">1. High-Contrast Active inside Brand Glass</div>
      <div className="relative">
        <DashboardFloatingNavSurface
          tabs={tabs.map((tab) => (
            <FloatingNavItem
              key={tab.id}
              icon={tab.icon}
              label={tab.label}
              isActive={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            />
          ))}
          profileTrigger={
            <FloatingNavProfileTrigger
              avatar={
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 shadow-inner">
                  <span className="text-[11px] font-bold text-white">FU</span>
                </div>
              }
              isActive={isProfileOpen}
              name="Felix"
              onClick={() => setIsProfileOpen((current) => !current)}
            />
          }
        />

        {isProfileOpen ? (
          <div className="absolute bottom-full right-0 z-[60] mb-4 w-52 rounded-2xl border border-white/10 bg-slate-800/95 p-4 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="mb-3 flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 shadow-inner">
                <span className="text-sm font-bold text-white">FU</span>
              </div>
              <div className="flex flex-col">
                <p className="text-sm font-semibold text-white">Felix User</p>
                <p className="text-[11px] text-slate-400">felix@example.com</p>
              </div>
            </div>
            <div className="flex w-full flex-col gap-1 text-sm">
              <button className="flex items-center gap-2 rounded-lg p-2 text-left text-slate-300 transition-colors hover:bg-white/5 hover:text-white">
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button className="flex items-center gap-2 rounded-lg p-2 text-left text-red-400 transition-colors hover:bg-red-500/10">
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
            <div className="absolute -bottom-2 right-8 h-4 w-4 rotate-45 border-b border-r border-white/10 bg-slate-800/95" />
          </div>
        ) : null}
      </div>
    </div>
  );
}


export default function UIPlaygroundPage() {
  const [items, setItems] = useState<IncomingMessageReviewItem[]>(() => createDemoItems());
  const [loading, setLoading] = useState(false);

  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const handleReset = async () => {
    setLoading(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    setItems(createDemoItems());
    setLoading(false);
  };

  return (
    <div className="space-y-6 pb-16">
      <section className="dashboard-surface p-5 sm:p-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-cyan-100/90">
          <Sparkles className="h-3.5 w-3.5" />
          Dev-only harness
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-300">
          This route renders the same incoming-review header and workspace used by the production page,
          but with demo data and local state so the design cannot drift from the real implementation.
        </p>
      </section>

      {/* --- SELECTED BOTTOM BAR DESIGN --- */}
      <section className="space-y-8 px-6 pt-8 pb-32 mt-8 relative z-0">
        <div className="max-w-4xl">
          <h2 className="text-xl font-medium text-white mb-2">Selected Floating Bottom Bar</h2>
          <p className="text-slate-400 text-sm">High-Contrast Active inside Brand Glass.</p>
        </div>
        
        <div className="flex flex-col items-center gap-16 w-full py-8">
          <MixedInteractiveVariant1 />
        </div>
      </section>

      {/* --------------------------------- */}

      <IncomingReviewPageHeader checking={loading} onCheckAgain={() => void handleReset()} />

      {items.length === 0 ? (
        <div className="dashboard-surface px-6 py-10">
          <EmptyState
            icon={Sparkles}
            title="Demo queue is empty"
            description="Reset the sandbox to restore the mock incoming rows."
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleReset()}
              className="mt-4 dashboard-pill px-4 text-sm font-medium text-white hover:bg-white/[0.08]"
            >
              Reset demo data
            </Button>
          </EmptyState>
        </div>
      ) : (
        <IncomingReviewWorkspace
          categories={DEMO_CATEGORIES}
          items={items}
          loading={loading}
          onApplyMerchantToAll={(incomingMessageId) => {
            setItems((currentItems) => {
              const updatedTransactions = applyMerchantOverrideToMatchingTransactions(
                currentItems,
                incomingMessageId
              );
              const updatedById = new Map(
                updatedTransactions.map((transaction) => [transaction.id, transaction])
              );

              return currentItems.map((item) => {
                const nextTransaction = updatedById.get(item.id);
                if (!nextTransaction) {
                  return item;
                }

                const nextIssues = mergeParsedTransactionReviewIssues(item.reviewIssues, nextTransaction);

                return {
                  ...item,
                  ...nextTransaction,
                  reviewIssues: nextIssues,
                  selected: hasBlockingParsedTransactionIssues(nextIssues) ? false : item.selected,
                };
              });
            });
          }}
          onDiscard={(incomingMessageId) => {
            setItems((currentItems) =>
              currentItems.filter((item) => item.incomingMessageId !== incomingMessageId)
            );
          }}
          onImport={() => {
            setItems((currentItems) => currentItems.filter((item) => !item.selected));
          }}
          onUpdate={(incomingMessageId, updates) => {
            setItems((currentItems) =>
              currentItems.map((item) => {
                if (item.incomingMessageId !== incomingMessageId) {
                  return item;
                }

                const nextDate = updates.date ?? item.date;
                const nextName = updates.name ?? updates.cleanedMerchant ?? item.name;
                const nextCleanedMerchant =
                  updates.cleanedMerchant ?? updates.name ?? item.cleanedMerchant ?? item.name;
                const nextItem: IncomingMessageReviewItem = {
                  ...item,
                  ...updates,
                  date: nextDate,
                  name: nextName,
                  cleanedMerchant: nextCleanedMerchant,
                };

                const nextIssues = mergeParsedTransactionReviewIssues(item.reviewIssues, nextItem);

                return {
                  ...nextItem,
                  selected: hasBlockingParsedTransactionIssues(nextIssues)
                    ? false
                    : (updates.selected ?? nextItem.selected),
                  reviewIssues: nextIssues,
                };
              })
            );
          }}
        />
      )}
    </div>
  );
}
