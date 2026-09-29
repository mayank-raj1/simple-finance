import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import { deactivatePushSubscription } from "@/lib/services/server/pushNotificationService";
import { unsubscribePushSubscriptionSchema } from "@/lib/types/notifications";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = unsubscribePushSubscriptionSchema.parse(await request.json());
    await deactivatePushSubscription(userId, body.endpoint, "user_unsubscribed");

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid unsubscribe request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Failed to disable push notifications." }, { status: 500 });
  }
}
