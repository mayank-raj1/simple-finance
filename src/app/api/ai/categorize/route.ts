import { NextRequest, NextResponse } from "next/server";
import { categorizeMerchant } from "@/lib/services/aiPipelineService";

interface CategorizeRequestBody {
  userId: string;
  rawDescription: string;
  cleanedMerchant: string;
  importSourceId?: string | null;
  type?: "income" | "expense";
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CategorizeRequestBody;
    if (!body.userId || !body.rawDescription || !body.cleanedMerchant) {
      return NextResponse.json(
        { error: "userId, rawDescription, and cleanedMerchant are required." },
        { status: 400 }
      );
    }

    const result = await categorizeMerchant(body.userId, {
      rawDescription: body.rawDescription,
      cleanedMerchant: body.cleanedMerchant,
      importSourceId: body.importSourceId,
      type: body.type,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Categorization failed", error);
    return NextResponse.json({ error: "Categorization failed." }, { status: 500 });
  }
}
