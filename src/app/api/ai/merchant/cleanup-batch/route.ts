import { NextRequest, NextResponse } from "next/server";
import { logApiFailure } from "@/lib/services/server/loggingService";
import { ZodError } from "zod";
import { cleanupMerchantBatch } from "@/lib/services/aiPipelineService";
import { cleanupBatchRequestSchema } from "@/lib/types/aiImport";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  let userId: string | undefined;

  try {
    ({ userId } = await requireAuthenticatedUser(request));
    const body = cleanupBatchRequestSchema.parse(await request.json());

    const result = await cleanupMerchantBatch(userId, body.items, {
      includeCategorization: body.includeCategorization ?? false,
      importSourceId: body.importSourceId,
    });
    return NextResponse.json({ results: result });
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid batch cleanup request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Batch merchant cleanup failed", error);
    logApiFailure({
      route: "/api/ai/merchant/cleanup-batch",
      method: request.method,
      error,
      userId,
      status: 500,
      durationMs: Date.now() - startedAt,
    });
    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;
    return NextResponse.json(
      { error: "Batch merchant cleanup failed.", details },
      { status: 500 }
    );
  }
}
