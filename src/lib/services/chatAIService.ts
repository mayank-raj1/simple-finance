import { fetchWithFirebaseAuth } from "@/lib/services/firebaseAuthenticatedApiClient";

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; details?: unknown }
      | null;
    const baseMessage = payload?.error || "Chat AI request failed.";
    if (typeof payload?.details === "string" && payload.details.trim()) {
      throw new Error(`${baseMessage} Details: ${payload.details}`);
    }
    throw new Error(baseMessage);
  }

  return (await response.json()) as T;
}

export async function sendChatMessage(
  _userId: string,
  chatId: string,
  userMessage: string
): Promise<string> {
  const response = await fetchWithFirebaseAuth("/api/ai/chat/respond", {
    method: "POST",
    body: JSON.stringify({ chatId, message: userMessage }),
  });

  const payload = await parseJsonResponse<{ response: string }>(response);
  return payload.response;
}

export async function generateChatTitle(firstMessage: string): Promise<string> {
  const response = await fetchWithFirebaseAuth("/api/ai/chat/title", {
    method: "POST",
    body: JSON.stringify({ firstMessage }),
  });

  const payload = await parseJsonResponse<{ title: string }>(response);
  return payload.title;
}
