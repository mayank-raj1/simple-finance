import { NextRequest, NextResponse } from "next/server";
import { categorizeMerchant } from "@/lib/services/aiPipelineService";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";
import { categorizeRequestSchema } from "@/lib/types/aiImport";
import { z } from "zod";

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = categorizeRequestSchema.parse(await request.json());

    const result = await categorizeMerchant(userId, {
      rawDescription: body.rawDescription,
      cleanedMerchant: body.cleanedMerchant,
      importSourceId: body.importSourceId,
      type: body.type,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid categorization request.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("Categorization failed", error);
    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;
    return NextResponse.json({ error: "Categorization failed.", details }, { status: 500 });
  }
}
