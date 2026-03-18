import { NextRequest, NextResponse } from "next/server";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import {
  generateIncomingMessageTokenServer,
  revokeIncomingMessageTokenServer,
} from "@/lib/services/server/incomingMessageServerService";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const result = await generateIncomingMessageTokenServer(userId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate token." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const settings = await revokeIncomingMessageTokenServer(userId);
    return NextResponse.json(settings);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to revoke token." }, { status: 500 });
  }
}
