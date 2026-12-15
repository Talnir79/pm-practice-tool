import { NextResponse } from "next/server";
import { requireUser } from "@/auth";
import { logAiError } from "@/src/ai/errors";
import { getAiProvider } from "@/src/ai/provider";
import { feedbackSchema } from "@/src/ai/schemas";
import { feedbackRequestSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  try {
    const input = feedbackRequestSchema.parse(await request.json());
    const { provider, mode } = getAiProvider();
    const data = feedbackSchema.parse(await provider.generateFeedback(input));
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    logAiError("feedback", error);
    return NextResponse.json(
      { error: "Feedback could not be generated. Your transcript is safe.", retryable: true },
      { status: 400 },
    );
  }
}
