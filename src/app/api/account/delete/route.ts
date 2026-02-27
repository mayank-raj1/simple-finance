import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const db = adminDb();
    const userDocRef = db.doc(`users/${userId}`);

    // Use Admin SDK recursive deletion so account cleanup does not depend on client Firestore rules.
    await db.recursiveDelete(userDocRef);
    await adminAuth().deleteUser(userId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const message =
      error instanceof Error ? error.message : "Account deletion failed.";
    console.error("Account deletion failed", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
