import { NextResponse } from "next/server";
import { getVapidPublicKey } from "@/lib/services/server/pushNotificationService";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ publicKey: getVapidPublicKey() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "VAPID public key is not configured." },
      { status: 503 }
    );
  }
}
