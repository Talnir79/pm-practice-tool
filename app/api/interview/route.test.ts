// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAiProvider } from "@/src/ai/provider";
import { MAX_ANSWER_CHARS, MAX_TRANSCRIPT_MESSAGES } from "@/src/ai/limits";
import { POST as interviewPost } from "./route";
import { POST as feedbackPost } from "../feedback/route";

vi.mock("@/src/ai/provider", () => ({ getAiProvider: vi.fn() }));
vi.mock("@/src/ai/errors", () => ({ logAiError: vi.fn() }));

function request(body: unknown) {
  return new Request("http://example.test/api/interview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const base = { mode: "ps", question: "Design a product for farm workers" };

beforeEach(() => {
  vi.mocked(getAiProvider).mockReset();
});

describe("interview and feedback routes", () => {
  it("explains an over-long answer and marks it as not retryable", async () => {
    const response = await interviewPost(
      request({
        ...base,
        transcript: [
          { role: "interviewer", content: "Go ahead." },
          { role: "candidate", content: "a".repeat(MAX_ANSWER_CHARS + 1) },
        ],
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/longer than 5,000 characters/),
      retryable: false,
    });
    expect(getAiProvider).not.toHaveBeenCalled();
  });

  it("tells the user to end the interview when it hits the message limit", async () => {
    const transcript = Array.from({ length: MAX_TRANSCRIPT_MESSAGES + 1 }, (_, index) => ({
      role: index % 2 === 0 ? "interviewer" : "candidate",
      content: "ok",
    }));
    const response = await feedbackPost(request({ ...base, transcript }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/message limit/),
      retryable: false,
    });
  });

  it("says how to set up Gemini when the key is missing", async () => {
    vi.mocked(getAiProvider).mockImplementation(() => {
      throw new Error("GEMINI_API_KEY is required for Gemini Free tier generation.");
    });
    const response = await interviewPost(request({ ...base, transcript: [] }));

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/GEMINI_API_KEY to \.env\.local/),
      retryable: false,
    });
  });

  it("marks a temporary Gemini outage as retryable", async () => {
    const outage = Object.assign(new Error("Service unavailable"), { status: 503 });
    vi.mocked(getAiProvider).mockReturnValue({
      mode: "gemini",
      provider: {
        nextInterviewTurn: vi.fn().mockRejectedValue(outage),
        generateFeedback: vi.fn(),
        generateExampleWalkthrough: vi.fn(),
      },
    });
    const response = await interviewPost(request({ ...base, transcript: [] }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ retryable: true });
  });
});
