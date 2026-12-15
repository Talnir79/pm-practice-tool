import { NextResponse } from "next/server";
import { requireUser } from "@/auth";
import { logAiError } from "@/src/ai/errors";
import { getAiProvider } from "@/src/ai/provider";
import { interviewerTurnSchema } from "@/src/ai/schemas";
import { interviewContextSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  try {
    const input = interviewContextSchema.parse(await request.json());
    const { provider, mode } = getAiProvider();
    const data = interviewerTurnSchema.parse(await provider.nextInterviewTurn(input));
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    logAiError("interview", error);
    return NextResponse.json(
      { error: "The interviewer could not continue this turn.", retryable: true },
      { status: 400 },
    );
  }
}
