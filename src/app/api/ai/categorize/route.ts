import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { categorizeMerchant } from "@/lib/services/aiPipelineService";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";

const categorizeRequestBodySchema = z.object({
  rawDescription: z.string().min(1),
  cleanedMerchant: z.string().min(1),
  importSourceId: z.string().nullable().optional(),
  type: z.enum(["income", "expense"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = categorizeRequestBodySchema.parse(await request.json());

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
      return NextResponse.json({ error: "Invalid categorization request." }, { status: 400 });
    }
    console.error("Categorization failed", error);
    return NextResponse.json({ error: "Categorization failed." }, { status: 500 });
  }
}
