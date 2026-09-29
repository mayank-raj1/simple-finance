import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { RequestAuthError } from "@/lib/server/auth";
import {
  authorizeNotificationSender,
  enforceNotificationSendRateLimit,
  NotificationAuthorizationError,
} from "@/lib/server/notificationAuthorization";
import { sendPushNotification } from "@/lib/services/server/pushNotificationService";
import { sendNotificationRequestSchema } from "@/lib/types/notifications";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const sender = await authorizeNotificationSender(request);
    enforceNotificationSendRateLimit(sender.actorId);

    const body = sendNotificationRequestSchema.parse(await request.json());
    const result = await sendPushNotification(body, sender.actorId);

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError || error instanceof NotificationAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid notification send request.", details: error.flatten() },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Failed to send push notification." }, { status: 500 });
  }
}
