import { NextResponse } from "next/server";
import { requireUser } from "@/auth";
import { logAiError } from "@/src/ai/errors";
import { getAiProvider } from "@/src/ai/provider";
import { validateExampleWalkthrough } from "@/src/ai/schemas";
import { exampleRequestSchema } from "@/src/ai/types";
import { classifyExampleError } from "@/src/ai/quota";

export async function POST(request: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const parsed = exampleRequestSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "The example request is invalid. Choose a question and try again.",
        errorKind: "validation",
        retryable: false,
      },
      { status: 400 },
    );
  }

  try {
    const input = parsed.data;
    const { provider, mode } = getAiProvider();
    const generated = await provider.generateExampleWalkthrough(input);
    const data = validateExampleWalkthrough(input.mode, generated);
    return NextResponse.json({ data, providerMode: mode });
  } catch (error) {
    logAiError("example", error);
    const classified = classifyExampleError(error);
    if (classified.kind === "free-tier-unavailable") {
      return NextResponse.json(
        {
          error: "Gemini Free tier is unavailable for this API key or region. No paid fallback was used.",
          errorKind: classified.kind,
          retryable: false,
        },
        { status: 400 },
      );
    }
    if (classified.kind === "daily-quota") {
      return NextResponse.json(
        {
          error: "Today's Gemini Free-tier quota is used up. It resets at midnight Pacific.",
          errorKind: classified.kind,
          retryable: true,
          retryAt: classified.retryAt,
        },
        { status: 429 },
      );
    }
    if (classified.kind === "quota") {
      return NextResponse.json(
        {
          error: "Gemini's free quota is temporarily unavailable. Try again when the timer ends.",
          errorKind: classified.kind,
          retryable: true,
          ...(classified.retryAt ? { retryAt: classified.retryAt } : {}),
        },
        { status: 429 },
      );
    }
    if (classified.kind === "overloaded") {
      return NextResponse.json(
        {
          error: "Gemini is temporarily busy. Try again when the timer ends.",
          errorKind: classified.kind,
          retryable: true,
          retryAt: classified.retryAt,
        },
        { status: 503 },
      );
    }
    return NextResponse.json(
      {
        error: "Gemini could not generate this answer. Please try again.",
        errorKind: "generic",
        retryable: true,
      },
      { status: 502 },
    );
  }
}
