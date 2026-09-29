import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { upsertPushSubscription } from "@/lib/services/server/pushNotificationService";
import { pushSubscriptionPayloadSchema } from "@/lib/types/notifications";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = pushSubscriptionPayloadSchema.parse(await request.json());
    const result = await upsertPushSubscription(userId, body);

    return NextResponse.json({ success: true, subscriptionId: result.subscriptionId });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid push subscription payload.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Failed to save push subscription." }, { status: 500 });
  }
}
