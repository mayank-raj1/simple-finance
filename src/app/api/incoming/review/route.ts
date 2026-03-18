import { NextRequest, NextResponse } from "next/server";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { getIncomingMessageReviewServer } from "@/lib/services/server/incomingMessageServerService";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const result = await getIncomingMessageReviewServer(userId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to load incoming review items." }, { status: 500 });
  }
}
