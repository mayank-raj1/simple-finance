import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";
import { generateChatTitleServer } from "@/lib/services/server/chatAiServerService";

const requestSchema = z.object({
  firstMessage: z.string().trim().min(1).max(2000),
});

export async function POST(request: NextRequest) {
  try {
    await requireAuthenticatedUser(request);
    const body = requestSchema.parse(await request.json());
    const title = await generateChatTitleServer(body.firstMessage);
    return NextResponse.json({ title });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid chat title request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Chat title generation failed", error);
    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;
    return NextResponse.json({ error: "Chat title generation failed.", details }, { status: 500 });
  }
}
