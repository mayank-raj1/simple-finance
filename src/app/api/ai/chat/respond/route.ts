import { NextRequest, NextResponse } from "next/server";
import { logApiFailure } from "@/lib/services/server/loggingService";
import { z } from "zod";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";
import { sendChatMessageServer } from "@/lib/services/server/chatAiServerService";

const requestSchema = z.object({
  chatId: z.string().min(1),
  message: z.string().trim().min(1).max(4000),
});

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  let userId: string | undefined;

  try {
    ({ userId } = await requireAuthenticatedUser(request));
    const body = requestSchema.parse(await request.json());
    const response = await sendChatMessageServer(userId, body.chatId, body.message);
    return NextResponse.json({ response });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid chat request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Chat response failed", error);
    logApiFailure({
      route: "/api/ai/chat/respond",
      method: request.method,
      error,
      userId,
      status: 500,
      durationMs: Date.now() - startedAt,
    });
    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;
    return NextResponse.json({ error: "Chat response failed.", details }, { status: 500 });
  }
}
