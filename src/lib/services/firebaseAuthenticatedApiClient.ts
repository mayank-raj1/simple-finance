import { auth } from "@/lib/firebase/config";
import { isDemoMode } from "@/lib/demo/config";

export const SESSION_EXPIRED_MESSAGE = "Session expired. Please sign in again.";

async function getCurrentUserToken(forceRefresh: boolean): Promise<string> {
  const currentUser = auth().currentUser;
  if (!currentUser) {
    throw new Error("Not authenticated");
  }

  return currentUser.getIdToken(forceRefresh);
}

function withAuthHeaders(headers: HeadersInit | undefined, token: string): Headers {
  const nextHeaders = new Headers(headers);

  if (!nextHeaders.has("Content-Type")) {
    nextHeaders.set("Content-Type", "application/json");
  }

  nextHeaders.set("Authorization", `Bearer ${token}`);
  return nextHeaders;
}

async function sendAuthenticatedRequest(
  input: RequestInfo | URL,
  init: RequestInit,
  forceRefresh: boolean
): Promise<Response> {
  const token = await getCurrentUserToken(forceRefresh);

  return fetch(input, {
    ...init,
    headers: withAuthHeaders(init.headers, token),
  });
}

export async function fetchWithFirebaseAuth(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  if (isDemoMode) {
    // Demo deployments answer API calls in the browser against demo data.
    const { handleDemoApiRequest } = await import("@/lib/demo/demoApi");
    return handleDemoApiRequest(input, init);
  }

  const response = await sendAuthenticatedRequest(input, init, false);
  if (response.status !== 401) {
    return response;
  }

  const retriedResponse = await sendAuthenticatedRequest(input, init, true);
  if (retriedResponse.status === 401) {
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }

  return retriedResponse;
}
