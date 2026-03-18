import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";

export const runtime = "nodejs";

const USER_SUBCOLLECTIONS_TO_DELETE = [
  "categories",
  "incomingMessages",
  "importSources",
  "merchantMappings",
  "monthlyIncome",
  "recurringTransactions",
  "rules",
  "tags",
  "transactions",
] as const;

const BATCH_SIZE = 400;

async function deleteCollectionDocumentsInBatches(
  collectionRef: FirebaseFirestore.CollectionReference
): Promise<void> {
  while (true) {
    const snapshot = await collectionRef.limit(BATCH_SIZE).get();
    if (snapshot.empty) {
      return;
    }

    const batch = adminDb().batch();
    for (const snapshotDoc of snapshot.docs) {
      batch.delete(snapshotDoc.ref);
    }
    await batch.commit();
  }
}

async function deleteUserChatsAndMessages(userId: string): Promise<void> {
  const chatsRef = adminDb().collection("users").doc(userId).collection("chats");
  const chatsSnapshot = await chatsRef.get();

  for (const chatDoc of chatsSnapshot.docs) {
    await deleteCollectionDocumentsInBatches(chatDoc.ref.collection("messages"));
  }

  await deleteCollectionDocumentsInBatches(chatsRef);
}

async function deleteUserFirestoreData(userId: string): Promise<void> {
  const userDocRef = adminDb().collection("users").doc(userId);
  const userSnapshot = await userDocRef.get();
  const activeTokenHash =
    (userSnapshot.data() as { incomingMessageSettings?: { activeTokenHash?: string | null } } | undefined)
      ?.incomingMessageSettings?.activeTokenHash ?? null;

  for (const subcollectionName of USER_SUBCOLLECTIONS_TO_DELETE) {
    await deleteCollectionDocumentsInBatches(userDocRef.collection(subcollectionName));
  }

  await deleteUserChatsAndMessages(userId);
  await userDocRef.delete();

  if (activeTokenHash) {
    await adminDb().collection("incomingMessageTokens").doc(activeTokenHash).delete().catch(() => {});
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);

    await deleteUserFirestoreData(userId);

    try {
      await adminAuth().deleteUser(userId);
    } catch (error) {
      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof (error as { code: unknown }).code === "string"
          ? (error as { code: string }).code
          : "";

      if (code !== "auth/user-not-found") {
        throw error;
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const message = error instanceof Error ? error.message : "Account deletion failed.";
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (typeof (error as { code: unknown }).code === "string" ||
        typeof (error as { code: unknown }).code === "number")
        ? String((error as { code: string | number }).code)
        : "";

    console.error("Account deletion failed", error);
    return NextResponse.json(
      { error: code ? `${message} (code: ${code})` : message },
      { status: 500 }
    );
  }
}
