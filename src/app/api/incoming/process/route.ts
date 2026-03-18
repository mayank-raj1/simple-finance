import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { processIncomingMessagesServer } from "@/lib/services/server/incomingMessageServerService";
import { incomingMessageProcessRequestSchema } from "@/lib/types/incomingMessage";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = incomingMessageProcessRequestSchema.parse(await request.json());
    const result = await processIncomingMessagesServer(userId, body.timezone);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid incoming process request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Failed to process queued messages." }, { status: 500 });
  }
}
