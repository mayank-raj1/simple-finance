import { NextRequest, NextResponse } from "next/server";
import { cleanupMerchantBatch } from "@/lib/services/aiPipelineService";
import { CleanupBatchItem } from "@/lib/types/aiImport";

interface CleanupBatchRequestBody {
  userId: string;
  items: CleanupBatchItem[];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CleanupBatchRequestBody;
    if (!body.userId || !Array.isArray(body.items)) {
      return NextResponse.json(
        { error: "userId and items are required." },
        { status: 400 }
      );
    }

    const result = await cleanupMerchantBatch(body.userId, body.items);
    return NextResponse.json({ results: result });
  } catch (error) {
    console.error("Batch merchant cleanup failed", error);
    return NextResponse.json(
      { error: "Batch merchant cleanup failed." },
      { status: 500 }
    );
  }
}
