import { NextRequest, NextResponse } from "next/server";
import { categorizeMerchantBatch } from "@/lib/services/aiPipelineService";
import { CategorizeBatchItem } from "@/lib/types/aiImport";

interface CategorizeBatchRequestBody {
  userId: string;
  importSourceId?: string | null;
  items: CategorizeBatchItem[];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CategorizeBatchRequestBody;
    if (!body.userId || !Array.isArray(body.items)) {
      return NextResponse.json(
        { error: "userId and items are required." },
        { status: 400 }
      );
    }

    const result = await categorizeMerchantBatch(
      body.userId,
      body.items,
      body.importSourceId
    );

    return NextResponse.json({ results: result });
  } catch (error) {
    console.error("Batch categorization failed", error);
    return NextResponse.json(
      { error: "Batch categorization failed." },
      { status: 500 }
    );
  }
}
