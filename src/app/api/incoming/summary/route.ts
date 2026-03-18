import { NextRequest, NextResponse } from "next/server";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { getIncomingMessageSummaryServer } from "@/lib/services/server/incomingMessageServerService";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const summary = await getIncomingMessageSummaryServer(userId);
    return NextResponse.json(summary);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to load incoming message summary." }, { status: 500 });
  }
}
