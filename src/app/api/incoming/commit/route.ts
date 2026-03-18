import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { commitIncomingMessageReviewServer } from "@/lib/services/server/incomingMessageServerService";
import { incomingMessageCommitRequestSchema } from "@/lib/types/incomingMessage";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = incomingMessageCommitRequestSchema.parse(await request.json());
    const result = await commitIncomingMessageReviewServer(userId, body.transactions);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid incoming commit request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to import queued messages." },
      { status: 400 }
    );
  }
}
