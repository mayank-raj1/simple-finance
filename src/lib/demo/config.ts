/**
 * Demo mode configuration.
 *
 * Enable by setting `NEXT_PUBLIC_DEMO_MODE=true` for a deployment. The value is inlined
 * at build time, so demo mode is decided per deployment (not per request).
 *
 * In demo mode:
 * - Google sign-in is replaced by a "Start demo" welcome screen.
 * - All Firestore reads/writes go to an in-browser store (sessionStorage) seeded with fake data.
 * - Authenticated API calls (AI, incoming messages, notifications) are answered by
 *   scripted in-browser handlers; the server is never contacted.
 * - A guided tour walks the visitor through the key features.
 */
function readDemoFlag(value: string | undefined): boolean {
  if (!value) return false;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export const isDemoMode: boolean = readDemoFlag(process.env.NEXT_PUBLIC_DEMO_MODE);

export const DEMO_USER_ID = "demo-user";
export const DEMO_USER_EMAIL = "alex.rivera@demo.simplefinance.app";
export const DEMO_USER_DISPLAY_NAME = "Alex Rivera";

/** sessionStorage keys (bump the version to invalidate stored demo sessions after seed changes). */
export const DEMO_STORAGE_KEYS = {
  store: "simple-finance.demo.store.v1",
  session: "simple-finance.demo.session.v1",
  tour: "simple-finance.demo.tour.v1",
} as const;

export const DEMO_DISABLED_MESSAGE = "This feature is disabled in the demo.";
