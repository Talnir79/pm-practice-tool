import { NextResponse } from "next/server";
import { getAiProvider } from "@/src/ai/provider";
import { feedbackSchema } from "@/src/ai/schemas";
import { feedbackRequestSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  try {
    const input = feedbackRequestSchema.parse(await request.json());
    const { provider, mode } = getAiProvider();
    const data = feedbackSchema.parse(await provider.generateFeedback(input));
    return NextResponse.json({ data, providerMode: mode });
  } catch {
    return NextResponse.json(
      { error: "Feedback could not be generated. Your transcript is safe.", retryable: true },
      { status: 400 },
    );
  }
}
