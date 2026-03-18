import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { discardIncomingMessagesServer } from "@/lib/services/server/incomingMessageServerService";
import { incomingMessageDiscardRequestSchema } from "@/lib/types/incomingMessage";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = incomingMessageDiscardRequestSchema.parse(await request.json());
    const result = await discardIncomingMessagesServer(userId, body.incomingMessageIds);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid incoming discard request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Failed to discard queued messages." }, { status: 500 });
  }
}
