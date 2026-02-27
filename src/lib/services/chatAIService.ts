import { auth } from "@/lib/firebase/config";

async function getAuthHeaders(): Promise<HeadersInit> {
  const currentUser = auth().currentUser;
  if (!currentUser) {
    throw new Error("Not authenticated");
  }

  const token = await currentUser.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error || "Chat AI request failed.");
  }

  return (await response.json()) as T;
}

export async function sendChatMessage(
  _userId: string,
  chatId: string,
  userMessage: string
): Promise<string> {
  const response = await fetch("/api/ai/chat/respond", {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ chatId, message: userMessage }),
  });

  const payload = await parseJsonResponse<{ response: string }>(response);
  return payload.response;
}

export async function generateChatTitle(firstMessage: string): Promise<string> {
  const response = await fetch("/api/ai/chat/title", {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ firstMessage }),
  });

  const payload = await parseJsonResponse<{ title: string }>(response);
  return payload.title;
}
