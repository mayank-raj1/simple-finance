import { NextRequest, NextResponse } from "next/server";
import { cleanupMerchant } from "@/lib/services/aiPipelineService";

interface CleanupRequestBody {
  userId: string;
  rawDescription: string;
  overrideCleanedName?: string;
  categoryId?: string | null;
  applyToExistingTransactions?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CleanupRequestBody;
    if (!body.userId || !body.rawDescription) {
      return NextResponse.json(
        { error: "userId and rawDescription are required." },
        { status: 400 }
      );
    }

    const result = await cleanupMerchant(body.userId, body.rawDescription, {
      overrideCleanedName: body.overrideCleanedName,
      categoryId: body.categoryId,
      applyToExistingTransactions: body.applyToExistingTransactions,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Merchant cleanup failed", error);
    return NextResponse.json({ error: "Merchant cleanup failed." }, { status: 500 });
  }
}
