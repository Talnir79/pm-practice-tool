import { NextResponse } from "next/server";
import { getAiProvider } from "@/src/ai/provider";
import { invalidRequestResponse, providerErrorResponse } from "@/src/ai/route-errors";
import { interviewerTurnSchema } from "@/src/ai/schemas";
import { interviewContextSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  const parsed = interviewContextSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return invalidRequestResponse(parsed.error);

  try {
    const { provider, mode } = getAiProvider();
    const data = interviewerTurnSchema.parse(await provider.nextInterviewTurn(parsed.data));
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    return providerErrorResponse(
      "interview",
      error,
      "The interviewer could not continue this turn. Your answer is saved, so retry.",
    );
  }
}
