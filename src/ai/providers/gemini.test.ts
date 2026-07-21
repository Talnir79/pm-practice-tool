import { describe, expect, it, vi } from "vitest";
import type { AiProvider } from "../types";
import {
  createGeminiProvider,
  type GeminiClient,
  type GeminiGenerate,
} from "./gemini";

const validTurn = {
  phase: "assumptions",
  message: "What assumptions would you make first?",
  progress: 10,
  waitingForUser: true,
  isComplete: false,
  responseType: "open",
};

const validFeedback = {
  overallScore: 4,
  dimensions: [
    {
      id: "structure",
      label: "Structure",
      score: 4,
      observation: "The answer followed a clear sequence.",
    },
  ],
  whatWorked: ["Clear prioritization"],
  whatToImprove: ["Quantify the target outcome"],
  nextActions: ["Define one north-star metric", "Name one guardrail"],
};

const sectionDetails = {
  conclusion: "Make one concrete decision and connect it to the answer's goal.",
  sectionAnswer:
    "I would make one concrete decision, state the assumption behind it, and connect that choice to the segment, problem, and goal already established so the complete interview answer remains coherent.",
  assumptions: ["The interviewer accepts a focused initial market."],
  decisionCriteria: ["Frequency of the research need", "Ease of observing the workflow"],
  tradeoffs: ["Depth over broad initial reach"],
  rationale: "A narrow segment makes the first release testable.",
};

const validExampleWalkthrough = {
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

type JsonSchema = Record<string, unknown>;

const operationCases: Array<{
  name: string;
  response: unknown;
  run: (provider: AiProvider) => Promise<unknown>;
  expectedSchema: JsonSchema;
}> = [
  {
    name: "interview turns",
    response: validTurn,
    run: (provider) =>
      provider.nextInterviewTurn({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [],
      }),
    expectedSchema: {
      type: "object",
      properties: {
        message: { type: "string" },
        progress: { type: "integer", minimum: 0, maximum: 100 },
        responseType: { enum: ["open", "probe", "advance", "clarify", "complete"] },
      },
      required: expect.arrayContaining(["phase", "message", "progress", "responseType"]),
      additionalProperties: false,
    },
  },
  {
    name: "feedback",
    response: validFeedback,
    run: (provider) =>
      provider.generateFeedback({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [{ role: "candidate", content: "I would focus on students." }],
      }),
    expectedSchema: {
      type: "object",
      properties: {
        dimensions: {
          type: "array",
          minItems: 1,
          maxItems: 8,
          items: {
            type: "object",
            properties: {
              score: { type: "integer", minimum: 1, maximum: 5 },
            },
          },
        },
        whatWorked: { type: "array", minItems: 1, maxItems: 4, items: { type: "string" } },
      },
      required: expect.arrayContaining(["overallScore", "dimensions", "nextActions"]),
    },
  },
  {
    name: "complete example walkthroughs",
    response: validExampleWalkthrough,
    run: (provider) =>
      provider.generateExampleWalkthrough({
        mode: "ps",
        question: "Design a product for libraries",
      }),
    expectedSchema: {
      type: "object",
      properties: {
        sections: {
          type: "array",
          minItems: 7,
          maxItems: 7,
          items: {
            type: "object",
            properties: {
              sectionAnswer: { type: "string" },
              assumptions: { type: "array", minItems: 1, maxItems: 3 },
              decisionCriteria: { type: "array", minItems: 1, maxItems: 3 },
            },
          },
        },
      },
      required: ["sections"],
      additionalProperties: false,
    },
  },
];

describe("Gemini AI provider", () => {
  it("retries the primary model once after a transient availability error", async () => {
    const generate = vi.fn<GeminiGenerate>()
      .mockRejectedValueOnce(Object.assign(new Error("UNAVAILABLE"), { status: 503 }))
      .mockResolvedValueOnce(JSON.stringify(validTurn));
    const sleep = vi.fn().mockResolvedValue(undefined);
    const provider = createGeminiProvider("test-key", {
      model: "gemini-primary",
      fallbackModel: "gemini-fallback",
      retryDelayMs: 1_000,
      sleep,
      generate,
    });

    await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a library product",
      transcript: [],
    });

    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls.map(([request]) => request.model)).toEqual([
      "gemini-primary",
      "gemini-primary",
    ]);
    expect(sleep).toHaveBeenCalledWith(1_000);
  });

  it("uses the free-tier fallback after two transient primary failures", async () => {
    const unavailable = () => Object.assign(new Error("UNAVAILABLE"), { status: 503 });
    const generate = vi.fn<GeminiGenerate>()
      .mockRejectedValueOnce(unavailable())
      .mockRejectedValueOnce(unavailable())
      .mockResolvedValueOnce(JSON.stringify(validTurn));
    const provider = createGeminiProvider("test-key", {
      model: "gemini-primary",
      fallbackModel: "gemini-3.1-flash-lite",
      retryDelayMs: 0,
      sleep: vi.fn().mockResolvedValue(undefined),
      generate,
    });

    await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a library product",
      transcript: [],
    });

    expect(generate.mock.calls.map(([request]) => request.model)).toEqual([
      "gemini-primary",
      "gemini-primary",
      "gemini-3.1-flash-lite",
    ]);
  });

  it("does not retry a non-transient provider failure", async () => {
    const generate = vi.fn<GeminiGenerate>()
      .mockRejectedValueOnce(Object.assign(new Error("PERMISSION_DENIED"), { status: 403 }));
    const provider = createGeminiProvider("test-key", {
      generate,
      sleep: vi.fn().mockResolvedValue(undefined),
    });

    await expect(provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a library product",
      transcript: [],
    })).rejects.toMatchObject({ status: 403 });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it.each(operationCases)(
    "sends a supported response JSON schema for $name",
    async ({ response, run, expectedSchema }) => {
      const generateContent = vi
        .fn<GeminiClient["models"]["generateContent"]>()
        .mockResolvedValueOnce({ text: JSON.stringify(response) });
      const client: GeminiClient = { models: { generateContent } };
      const provider = createGeminiProvider("test-key", {
        model: "gemini-test",
        client,
      });

      await run(provider);

      const request = generateContent.mock.calls.at(-1)?.[0];
      expect(request).toMatchObject({
        model: "gemini-test",
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: expectedSchema,
        },
      });
      expect(JSON.stringify(request.config.responseJsonSchema)).not.toMatch(
        /"(?:minLength|maxLength)"/,
      );
    },
  );

  it("requests structured JSON and validates an interview turn", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(JSON.stringify(validTurn));
    const provider = createGeminiProvider("test-key", {
      model: "gemini-test",
      generate,
    });

    const result = await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [],
    });

    expect(result).toEqual(validTurn);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-test",
        input: expect.objectContaining({ mode: "ps" }),
      }),
    );
  });

  it("rejects JSON that violates the existing response schema", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(
      JSON.stringify({ ...validTurn, progress: 101 }),
    );
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [],
      }),
    ).rejects.toThrow();
  });

  it("rejects an empty Gemini response", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue("");
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "at",
        question: "Set goals for Stories",
        transcript: [],
      }),
    ).rejects.toThrow("Gemini returned no text");
  });
});
