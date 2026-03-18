import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import { hasBlockingParsedTransactionIssues } from "@/lib/utils/parsedTransactionReview";

export const INCOMING_REVIEW_FILTERS = ["all", "ready", "review", "fix"] as const;

export type IncomingReviewFilter = (typeof INCOMING_REVIEW_FILTERS)[number];
export type IncomingReviewStatus = Exclude<IncomingReviewFilter, "all">;

export interface IncomingReviewCounts {
  all: number;
  ready: number;
  review: number;
  fix: number;
  selected: number;
  selectedTotal: number;
}

export interface IncomingReviewSection {
  key: string;
  label: string | null;
  items: IncomingMessageReviewItem[];
}

export interface IncomingReviewPresentation {
  counts: IncomingReviewCounts;
  filteredCount: number;
  filteredSections: IncomingReviewSection[];
  multipleSources: boolean;
  readySelectableCount: number;
  allReadySelected: boolean;
  visibleSelectableCount: number;
  visibleSelectedCount: number;
  allVisibleSelectableSelected: boolean;
  someVisibleSelectableSelected: boolean;
}

interface BuildIncomingReviewPresentationOptions {
  items: IncomingMessageReviewItem[];
  categories: Category[];
  search: string;
  statusFilter: IncomingReviewFilter;
}

const STATUS_PRIORITY: Record<IncomingReviewStatus, number> = {
  ready: 0,
  review: 1,
  fix: 2,
};

function createCategoryMap(categories: Category[]): ReadonlyMap<string, Category> {
  return new Map(categories.map((category) => [category.id, category]));
}

export function getIncomingReviewStatus(
  item: Pick<IncomingMessageReviewItem, "reviewIssues">
): IncomingReviewStatus {
  const issues = item.reviewIssues || [];

  if (hasBlockingParsedTransactionIssues(issues)) {
    return "fix";
  }

  if (issues.length > 0) {
    return "review";
  }

  return "ready";
}

export function getIncomingReviewStatusLabel(status: IncomingReviewStatus): string {
  switch (status) {
    case "ready":
      return "Ready";
    case "review":
      return "Review";
    case "fix":
      return "Needs Fix";
    default: {
      const exhaustiveStatus: never = status;
      throw new Error(`Unhandled incoming review status: ${exhaustiveStatus}`);
    }
  }
}

export function getIncomingReviewPrimaryIssue(
  item: Pick<IncomingMessageReviewItem, "reviewIssues">
): string | null {
  return item.reviewIssues?.[0]?.message || null;
}

export function isSelectableIncomingReviewItem(
  item: Pick<IncomingMessageReviewItem, "reviewIssues">
): boolean {
  return getIncomingReviewStatus(item) !== "fix";
}

export function isReadyIncomingReviewItem(
  item: Pick<IncomingMessageReviewItem, "reviewIssues">
): boolean {
  return getIncomingReviewStatus(item) === "ready";
}

export function sortIncomingReviewItems(
  items: IncomingMessageReviewItem[]
): IncomingMessageReviewItem[] {
  return items.slice().sort((left, right) => {
    const statusDelta =
      STATUS_PRIORITY[getIncomingReviewStatus(left)] -
      STATUS_PRIORITY[getIncomingReviewStatus(right)];
    if (statusDelta !== 0) {
      return statusDelta;
    }

    const leftTime = Number.isNaN(left.date.getTime()) ? 0 : left.date.getTime();
    const rightTime = Number.isNaN(right.date.getTime()) ? 0 : right.date.getTime();
    if (leftTime !== rightTime) {
      return leftTime - rightTime;
    }

    const leftMerchant = (left.cleanedMerchant || left.name || "").toLowerCase();
    const rightMerchant = (right.cleanedMerchant || right.name || "").toLowerCase();
    return leftMerchant.localeCompare(rightMerchant);
  });
}

export function matchesIncomingReviewSearch(
  item: IncomingMessageReviewItem,
  search: string,
  categories: Category[]
): boolean {
  const query = search.trim().toLowerCase();
  if (!query) {
    return true;
  }

  const categoriesById = createCategoryMap(categories);
  const categoryName = item.categoryId ? categoriesById.get(item.categoryId)?.name || "" : "";
  const haystack = [
    item.cleanedMerchant,
    item.name,
    item.rawDescription,
    item.importSourceName,
    categoryName,
    getIncomingReviewStatusLabel(getIncomingReviewStatus(item)),
    ...(item.reviewIssues || []).map((issue) => issue.message),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

export function groupIncomingReviewItemsBySource(
  items: IncomingMessageReviewItem[]
): IncomingReviewSection[] {
  const groups = new Map<string, IncomingReviewSection>();

  items.forEach((item) => {
    const key = `${item.importSourceId ?? "none"}:${item.importSourceName ?? ""}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      return;
    }

    groups.set(key, {
      key,
      label: item.importSourceName || null,
      items: [item],
    });
  });

  return Array.from(groups.values());
}

export function buildIncomingReviewPresentation({
  items,
  categories,
  search,
  statusFilter,
}: BuildIncomingReviewPresentationOptions): IncomingReviewPresentation {
  const counts = items.reduce<IncomingReviewCounts>(
    (accumulator, item) => {
      const status = getIncomingReviewStatus(item);
      accumulator.all += 1;
      accumulator[status] += 1;
      if (item.selected) {
        accumulator.selected += 1;
        accumulator.selectedTotal += Math.abs(item.amount);
      }
      return accumulator;
    },
    {
      all: 0,
      ready: 0,
      review: 0,
      fix: 0,
      selected: 0,
      selectedTotal: 0,
    }
  );

  const sortedItems = sortIncomingReviewItems(items);
  const filteredItems = sortedItems.filter((item) => {
    const status = getIncomingReviewStatus(item);
    if (statusFilter !== "all" && status !== statusFilter) {
      return false;
    }

    return matchesIncomingReviewSearch(item, search, categories);
  });

  const filteredSections = groupIncomingReviewItemsBySource(filteredItems);
  const readyItems = items.filter(isReadyIncomingReviewItem);
  const visibleSelectableItems = filteredItems.filter(isSelectableIncomingReviewItem);
  const visibleSelectedCount = visibleSelectableItems.filter((item) => item.selected).length;

  return {
    counts,
    filteredCount: filteredItems.length,
    filteredSections,
    multipleSources: filteredSections.length > 1,
    readySelectableCount: readyItems.length,
    allReadySelected: readyItems.length > 0 && readyItems.every((item) => item.selected),
    visibleSelectableCount: visibleSelectableItems.length,
    visibleSelectedCount,
    allVisibleSelectableSelected:
      visibleSelectableItems.length > 0 &&
      visibleSelectableItems.every((item) => item.selected),
    someVisibleSelectableSelected:
      visibleSelectedCount > 0 &&
      visibleSelectedCount < visibleSelectableItems.length,
  };
}

export function getIncomingReviewTypeUpdate(
  item: IncomingMessageReviewItem,
  nextType: IncomingMessageReviewItem["type"],
  categories: Category[]
): Partial<IncomingMessageReviewItem> {
  const categoriesById = createCategoryMap(categories);
  const currentCategory = item.categoryId ? categoriesById.get(item.categoryId) : null;
  const shouldClearCategory = Boolean(
    currentCategory && currentCategory.classification !== nextType
  );

  return {
    type: nextType,
    amount: nextType === "income" ? -Math.abs(item.amount) : Math.abs(item.amount),
    categoryId: shouldClearCategory ? undefined : item.categoryId,
    ruleApplied: shouldClearCategory ? false : item.ruleApplied,
  };
}
