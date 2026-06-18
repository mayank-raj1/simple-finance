import { NextRequest, NextResponse } from "next/server";
import { logApiFailure } from "@/lib/services/server/loggingService";
import { ZodError } from "zod";
import { cleanupMerchant } from "@/lib/services/aiPipelineService";
import { cleanupRequestSchema } from "@/lib/types/aiImport";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  let userId: string | undefined;

  try {
    ({ userId } = await requireAuthenticatedUser(request));
    const body = cleanupRequestSchema.parse(await request.json());

    const result = await cleanupMerchant(userId, body.rawDescription, {
      overrideCleanedName: body.overrideCleanedName,
      categoryId: body.categoryId,
      applyToExistingTransactions: body.applyToExistingTransactions,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid cleanup request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Merchant cleanup failed", error);
    logApiFailure({
      route: "/api/ai/merchant/cleanup",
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
    return NextResponse.json({ error: "Merchant cleanup failed.", details }, { status: 500 });
  }
}
