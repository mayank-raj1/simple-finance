import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { enqueueIncomingMessageServer } from "@/lib/services/server/incomingMessageServerService";
import { incomingMessagePostRequestSchema } from "@/lib/types/incomingMessage";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = incomingMessagePostRequestSchema.parse(await request.json());
    await enqueueIncomingMessageServer(body.token, body.message);
    return NextResponse.json({ accepted: true }, { status: 202 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid incoming message request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Invalid or inactive token." }, { status: 401 });
  }
}
