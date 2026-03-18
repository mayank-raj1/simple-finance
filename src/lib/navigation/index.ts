import {
  Activity,
  FolderOpen,
  LogOut,
  PieChart,
  Settings,
  Tag,
  Upload,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavSurface = "primary" | "overflow";
export type NavMatchMode = "exact" | "prefix";
export type DashboardContentWidth = "workspace" | "centered";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  surface: NavSurface;
  matchMode: NavMatchMode;
}

export interface DashboardShellPolicy {
  showMobileFloatingNav: boolean;
  showDesktopFloatingNav: boolean;
  showMobileOverflowFallback: boolean;
  showDesktopAssistantRail: boolean;
  contentWidth: DashboardContentWidth;
}

export type AccountAction =
  | {
      id: "settings";
      label: string;
      href: string;
      icon: LucideIcon;
      kind: "link";
    }
  | {
      id: "sign-out";
      label: string;
      icon: LucideIcon;
      kind: "action";
      variant: "destructive";
    };

export const primaryNavItems: readonly NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    icon: PieChart,
    surface: "primary",
    matchMode: "exact",
  },
  {
    id: "transactions",
    label: "Activity",
    href: "/transactions",
    icon: Activity,
    surface: "primary",
    matchMode: "prefix",
  },
  {
    id: "budget",
    label: "Budget",
    href: "/budget",
    icon: Wallet,
    surface: "primary",
    matchMode: "prefix",
  },
] as const;

export const overflowNavItems: readonly NavItem[] = [
  {
    id: "import-csv",
    label: "Import CSV",
    href: "/transactions/import",
    icon: Upload,
    surface: "overflow",
    matchMode: "exact",
  },
  {
    id: "categories",
    label: "Categories",
    href: "/settings/categories",
    icon: FolderOpen,
    surface: "overflow",
    matchMode: "prefix",
  },
  {
    id: "tags",
    label: "Tags",
    href: "/tags",
    icon: Tag,
    surface: "overflow",
    matchMode: "prefix",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    surface: "overflow",
    matchMode: "exact",
  },
] as const;

// Compatibility export for legacy components during the shell transition.
export const secondaryNavItems = overflowNavItems;

export const accountActions: readonly AccountAction[] = [
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    kind: "link",
  },
  {
    id: "sign-out",
    label: "Sign out",
    icon: LogOut,
    kind: "action",
    variant: "destructive",
  },
] as const;

export function isNavItemActive(
  pathname: string,
  item: Pick<NavItem, "href" | "matchMode">
): boolean {
  if (item.matchMode === "exact") {
    return pathname === item.href;
  }

  if (item.href === "/") {
    return pathname === "/";
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function isMobileFocusedFlow(pathname: string): boolean {
  if (pathname.startsWith("/chat")) {
    return true;
  }

  if (pathname === "/transactions/import" || pathname === "/transactions/new") {
    return true;
  }

  if (pathname.startsWith("/budget/edit")) {
    return true;
  }

  const transactionSegments = pathname.split("/").filter(Boolean);

  if (
    transactionSegments[0] === "transactions" &&
    transactionSegments.length > 1 &&
    transactionSegments[1] !== "import" &&
    transactionSegments[1] !== "new"
  ) {
    return true;
  }

  return false;
}

function getDashboardContentWidth(pathname: string): DashboardContentWidth {
  if (pathname === "/") {
    return "workspace";
  }

  if (pathname === "/transactions") {
    return "workspace";
  }

  if (pathname === "/budget") {
    return "workspace";
  }

  if (pathname === "/reports") {
    return "workspace";
  }

  if (pathname === "/settings/categories") {
    return "workspace";
  }

  if (pathname === "/tags") {
    return "workspace";
  }

  return "centered";
}

export function isOverflowNavActive(pathname: string): boolean {
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return true;
  }

  return overflowNavItems.some((item) => isNavItemActive(pathname, item));
}

export function getDashboardShellPolicy(pathname: string): DashboardShellPolicy {
  const hideMobileFloatingNav = isMobileFocusedFlow(pathname);

  return {
    showMobileFloatingNav: !hideMobileFloatingNav,
    showDesktopFloatingNav: true,
    showMobileOverflowFallback: hideMobileFloatingNav,
    showDesktopAssistantRail: !pathname.startsWith("/chat"),
    contentWidth: getDashboardContentWidth(pathname),
  };
}

// Compatibility export for legacy components during the shell transition.
export function shouldShowMobileBottomDock(pathname: string): boolean {
  return getDashboardShellPolicy(pathname).showMobileFloatingNav;
}
