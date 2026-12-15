import { NextResponse } from "next/server";
import { getAiProvider } from "@/src/ai/provider";
import { invalidRequestResponse, providerErrorResponse } from "@/src/ai/route-errors";
import { feedbackSchema } from "@/src/ai/schemas";
import { feedbackRequestSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  const parsed = feedbackRequestSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return invalidRequestResponse(parsed.error);

  try {
    const { provider, mode } = getAiProvider();
    const data = feedbackSchema.parse(await provider.generateFeedback(parsed.data));
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    return providerErrorResponse(
      "feedback",
      error,
      "Feedback could not be generated. Your transcript is safe, so retry.",
    );
  }
}
