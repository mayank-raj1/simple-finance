import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import {
  getIncomingMessageSettingsServer,
  updateIncomingMessageSettingsServer,
} from "@/lib/services/server/incomingMessageServerService";
import { incomingMessageSettingsUpdateSchema } from "@/lib/types/incomingMessage";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const settings = await getIncomingMessageSettingsServer(userId);
    return NextResponse.json(settings);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to load incoming message settings." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = incomingMessageSettingsUpdateSchema.parse(await request.json());
    const settings = await updateIncomingMessageSettingsServer(userId, {
      defaultImportSourceId: body.defaultImportSourceId,
      autoImportReady: body.autoImportReady,
    });
    return NextResponse.json(settings);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid incoming settings update.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save incoming settings." },
      { status: 400 }
    );
  }
}
