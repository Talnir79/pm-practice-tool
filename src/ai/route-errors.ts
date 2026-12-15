import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { logAiError } from "./errors";
import { MAX_ANSWER_CHARS, MAX_TRANSCRIPT_MESSAGES } from "./limits";
import { classifyExampleError } from "./quota";

export const MISSING_KEY_MESSAGE =
  "Gemini isn't set up yet. Add GEMINI_API_KEY to .env.local and restart the app.";

export type RouteErrorBody = {
  error: string;
  retryable: boolean;
  retryAt?: number;
};

/** Explains why the request itself was rejected. Resending the same request will never work. */
export function invalidRequestResponse(error: ZodError | undefined) {
  const issue = error?.issues[0];
  const path = issue?.path ?? [];
  let message = "This request could not be read. Reload the page and try again.";
  if (issue?.code === "too_big" && path[0] === "transcript" && path.length === 1) {
    message = `This interview has reached the ${MAX_TRANSCRIPT_MESSAGES}-message limit. End the interview to get feedback.`;
  } else if (issue?.code === "too_big" && path.includes("content")) {
    message = `That answer is longer than ${MAX_ANSWER_CHARS.toLocaleString("en-US")} characters. Shorten it and send again.`;
  }
  return NextResponse.json<RouteErrorBody>({ error: message, retryable: false }, { status: 400 });
}

/** Turns a provider failure into a message the user can act on. */
export function providerErrorResponse(scope: string, error: unknown, fallbackMessage: string) {
  logAiError(scope, error);
  const message = error instanceof Error ? error.message : "";
  if (message.includes("GEMINI_API_KEY")) {
    return NextResponse.json<RouteErrorBody>(
      { error: MISSING_KEY_MESSAGE, retryable: false },
      { status: 500 },
    );
  }

  const classified = classifyExampleError(error);
  if (classified.kind === "free-tier-unavailable") {
    return NextResponse.json<RouteErrorBody>(
      {
        error: "Gemini Free tier is unavailable for this API key or region. No paid fallback was used.",
        retryable: false,
      },
      { status: 400 },
    );
  }
  if (classified.kind === "daily-quota") {
    return NextResponse.json<RouteErrorBody>(
      {
        error: "Today's Gemini Free-tier quota is used up. It resets at midnight Pacific. Your transcript is saved.",
        retryable: true,
        retryAt: classified.retryAt,
      },
      { status: 429 },
    );
  }
  if (classified.kind === "quota") {
    return NextResponse.json<RouteErrorBody>(
      {
        error: "Gemini's free quota is briefly used up. Wait a minute, then retry.",
        retryable: true,
        ...(classified.retryAt ? { retryAt: classified.retryAt } : {}),
      },
      { status: 429 },
    );
  }
  if (classified.kind === "overloaded") {
    return NextResponse.json<RouteErrorBody>(
      { error: "Gemini is temporarily busy. Wait a few seconds, then retry.", retryable: true },
      { status: 503 },
    );
  }
  return NextResponse.json<RouteErrorBody>(
    { error: fallbackMessage, retryable: true },
    { status: 502 },
  );
}
