import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { categorizeMerchantBatch } from "@/lib/services/aiPipelineService";
import { CategorizeBatchItem } from "@/lib/types/aiImport";
import { requireAuthenticatedUser, RequestAuthError } from "@/lib/server/auth";

const categorizeBatchItemSchema: z.ZodType<CategorizeBatchItem> = z.object({
  id: z.string().min(1),
  rawDescription: z.string(),
  cleanedMerchant: z.string().optional(),
  type: z.enum(["income", "expense"]).optional(),
});

const categorizeBatchRequestBodySchema = z.object({
  importSourceId: z.string().nullable().optional(),
  items: z.array(categorizeBatchItemSchema),
});

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuthenticatedUser(request);
    const body = categorizeBatchRequestBodySchema.parse(await request.json());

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
        { error: "Invalid batch categorization request." },
        { status: 400 }
      );
    }
    console.error("Batch categorization failed", error);
    return NextResponse.json(
      { error: "Batch categorization failed." },
      { status: 500 }
    );
  }
}
