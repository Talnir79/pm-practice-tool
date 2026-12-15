// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { requireUser } from "@/auth";
import { getAiProvider } from "@/src/ai/provider";
import { POST } from "./route";

vi.mock("@/src/ai/provider", () => ({ getAiProvider: vi.fn() }));
vi.mock("@/src/ai/errors", () => ({ logAiError: vi.fn() }));
vi.mock("@/auth", () => ({ requireUser: vi.fn(async () => null) }));

const sectionDetails = {
  conclusion: "Make one concrete choice and carry it through the answer.",
  sectionAnswer:
    "I would make one concrete choice, state the assumption behind it, and connect it to earlier decisions so the complete response remains coherent, specific, and easy for an interviewer to follow.",
  assumptions: ["Assume a focused first market."],
  decisionCriteria: ["User value", "Strategic fit"],
  tradeoffs: ["Depth over initial breadth"],
  rationale: "The choice is specific, testable, and connected to the goal.",
};

const walkthrough = {
  sections: [
    { phase: "framing", title: "Framing and game plan" },
    { phase: "motivation", title: "Product motivation" },
    { phase: "segmentation", title: "User segmentation" },
    { phase: "problem", title: "Prioritized problem" },
    { phase: "solution", title: "Solutions and prioritization" },
    { phase: "v1", title: "Version one" },
    { phase: "metrics", title: "Success metrics and risks" },
  ].map((section) => ({ ...section, ...sectionDetails })),
};

const input = {
  action: "generate",
  mode: "ps",
  question: "Design a product for libraries",
};

function request(body: unknown = input) {
  return new Request("http://example.test/api/example", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("example route", () => {
  const generateExampleWalkthrough = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAiProvider).mockReturnValue({
      mode: "gemini",
      provider: { generateExampleWalkthrough } as never,
    });
  });

  it("refuses signed-out callers without spending AI quota", async () => {
    vi.mocked(requireUser).mockResolvedValueOnce(
      NextResponse.json({ error: "Sign in required." }, { status: 401 }),
    );

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(getAiProvider).not.toHaveBeenCalled();
  });

  it("generates and validates one complete walkthrough", async () => {
    generateExampleWalkthrough.mockResolvedValueOnce(walkthrough);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: walkthrough, providerMode: "gemini" });
    expect(generateExampleWalkthrough).toHaveBeenCalledTimes(1);
    expect(generateExampleWalkthrough).toHaveBeenCalledWith(input);
  });

  it("returns safe retry metadata for quota exhaustion", async () => {
    generateExampleWalkthrough.mockRejectedValueOnce(
      Object.assign(new Error('429 RESOURCE_EXHAUSTED retryDelay: "30s"'), { status: 429 }),
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(body).toMatchObject({
      error: expect.stringMatching(/free quota/i),
      errorKind: "quota",
      retryable: true,
      retryAt: expect.any(Number),
    });
    expect(JSON.stringify(body)).not.toContain("RESOURCE_EXHAUSTED");
  });

  it("does not offer paid fallback when free tier is unavailable", async () => {
    generateExampleWalkthrough.mockRejectedValueOnce(
      Object.assign(new Error("FAILED_PRECONDITION: free tier is not available in your country"), {
        status: 400,
      }),
    );

    const response = await POST(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Gemini Free tier is unavailable for this API key or region. No paid fallback was used.",
      errorKind: "free-tier-unavailable",
      retryable: false,
    });
  });

  it("returns a retryable service-unavailable response when Gemini remains overloaded", async () => {
    generateExampleWalkthrough.mockRejectedValueOnce(
      Object.assign(new Error("503 UNAVAILABLE: high demand"), { status: 503 }),
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({
      error: "Gemini is temporarily busy. Try again when the timer ends.",
      errorKind: "overloaded",
      retryable: true,
      retryAt: expect.any(Number),
    });
  });

  it("returns a clear validation error without calling Gemini", async () => {
    const response = await POST(request({ ...input, action: "next" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ errorKind: "validation", retryable: false });
    expect(generateExampleWalkthrough).not.toHaveBeenCalled();
  });
});
