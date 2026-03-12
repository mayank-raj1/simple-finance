import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { categorizeMerchantBatch } from "@/lib/services/aiPipelineService";
import { categorizeBatchRequestSchema } from "@/lib/types/aiImport";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = categorizeBatchRequestSchema.parse(await request.json());

    const result = await categorizeMerchantBatch(
      userId,
      body.items,
      body.importSourceId
    );

    return NextResponse.json({ results: result });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid batch categorization request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Batch categorization failed", error);
    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;
    return NextResponse.json(
      { error: "Batch categorization failed.", details },
      { status: 500 }
    );
  }
}
