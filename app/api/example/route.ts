import { NextResponse } from "next/server";
import { logAiError } from "@/src/ai/errors";
import { getAiProvider } from "@/src/ai/provider";
import { exampleAnswerSchema, exampleSectionSchema } from "@/src/ai/schemas";
import { exampleRequestSchema } from "@/src/ai/types";

export async function POST(request: Request) {
  try {
    const input = exampleRequestSchema.parse(await request.json());
    const { provider, mode } = getAiProvider();
    const data =
      input.action === "next"
        ? exampleSectionSchema.parse(await provider.nextExampleSection(input))
        : exampleAnswerSchema.parse(await provider.answerExampleQuestion(input));
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    logAiError("example", error);
    return NextResponse.json(
      { error: "The example coach could not respond.", retryable: true },
      { status: 400 },
    );
  }
}
