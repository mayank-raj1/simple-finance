import type { User } from "firebase/auth";
import { DEMO_USER_DISPLAY_NAME, DEMO_USER_EMAIL, DEMO_USER_ID } from "./config";

/**
 * Minimal stand-in for a Firebase `User`. Only the fields the app reads are meaningful;
 * token/reload methods resolve to harmless values so nothing in demo mode hits the network.
 * A single shared instance keeps `user` referentially stable for React effects.
 */
const demoUser = {
  uid: DEMO_USER_ID,
  email: DEMO_USER_EMAIL,
  emailVerified: true,
  displayName: DEMO_USER_DISPLAY_NAME,
  photoURL: null,
  phoneNumber: null,
  isAnonymous: false,
  tenantId: null,
  providerId: "demo",
  providerData: [],
  refreshToken: "",
  metadata: {},
  getIdToken: async () => "demo-token",
  getIdTokenResult: async () => {
    throw new Error("ID token results are not available in demo mode.");
  },
  reload: async () => undefined,
  delete: async () => {
    throw new Error("Deleting the demo account is disabled.");
  },
  toJSON: () => ({ uid: DEMO_USER_ID, email: DEMO_USER_EMAIL, displayName: DEMO_USER_DISPLAY_NAME }),
} as unknown as User;

export function getDemoUser(): User {
  return demoUser;
}
