import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { cleanupMerchant } from "@/lib/services/aiPipelineService";
import { cleanupRequestSchema } from "@/lib/types/aiImport";

export async function POST(request: NextRequest) {
  try {
    const body = cleanupRequestSchema.parse(await request.json());

    const result = await cleanupMerchant(body.userId, body.rawDescription, {
      overrideCleanedName: body.overrideCleanedName,
      categoryId: body.categoryId,
      applyToExistingTransactions: body.applyToExistingTransactions,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid cleanup request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Merchant cleanup failed", error);
    return NextResponse.json({ error: "Merchant cleanup failed." }, { status: 500 });
  }
}
